import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import request from "supertest";
import app from "../src/app";

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret-key-123";

let replicaSet: MongoMemoryReplSet;

beforeAll(async () => {
  replicaSet = await MongoMemoryReplSet.create({
    replSet: { count: 1 }
  });
  await mongoose.connect(replicaSet.getUri());
}, 60000);

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  await replicaSet.stop();
}, 60000);

async function signupOrg(name: string, email: string, organizationName: string) {
  const res = await request(app)
    .post("/auth/signup")
    .send({
      name,
      email,
      password: "Password123!",
      organizationName
    });
  expect(res.status).toBe(201);
  return res.body.token as string;
}

async function createClient(token: string, name: string, email: string) {
  const res = await request(app)
    .post("/clients")
    .set("Authorization", `Bearer ${token}`)
    .send({ name, email });
  expect(res.status).toBe(201);
  return res.body._id as string;
}

async function createInvoice(
  token: string,
  payload: {
    clientId: string;
    amount: number;
    status: "DRAFT" | "SENT" | "PAID" | "OVERDUE";
    dueDate: string;
    paidAt?: string;
  }
) {
  const res = await request(app)
    .post("/invoices")
    .set("Authorization", `Bearer ${token}`)
    .send(payload);
  expect(res.status).toBe(201);
  return res.body;
}

describe("Dashboard overview", () => {
  it("Test 8: returns zeroed summary and empty arrays for an organization with no invoices", async () => {
    const emptyToken = await signupOrg("Empty Owner", "empty@test.com", "Empty Org");

    const res = await request(app)
      .get("/dashboard/overview")
      .set("Authorization", `Bearer ${emptyToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      summary: {
        totalRevenue: 0,
        paidInvoiceCount: 0,
        totalOutstanding: 0,
        outstandingInvoiceCount: 0,
        overdueAmount: 0,
        overdueCount: 0
      },
      monthlyRevenue: [],
      latePayingClients: []
    });
  });

  it("Tests 2-7: computes revenue, outstanding, overdue, client/date filters, and tenant isolation", async () => {
    const alphaToken = await signupOrg("Alpha Owner", "alpha-dash@test.com", "Alpha Studio");
    const betaToken = await signupOrg("Beta Owner", "beta-dash@test.com", "Beta Agency");

    const alphaClientA = await createClient(alphaToken, "Acme Corp", "acme@alpha.test");
    const alphaClientB = await createClient(alphaToken, "Globex", "globex@alpha.test");
    const betaClient = await createClient(betaToken, "Beta Client", "client@beta.test");

    // Test 2: Paid invoice (paid on time in Oct 2026)
    await createInvoice(alphaToken, {
      clientId: alphaClientA,
      amount: 150000,
      status: "PAID",
      dueDate: "2026-10-20T00:00:00.000Z",
      paidAt: "2026-10-15T00:00:00.000Z"
    });

    // Paid late invoice for Client B (due Nov 01, paid Nov 10 => 9 days late)
    await createInvoice(alphaToken, {
      clientId: alphaClientB,
      amount: 250000,
      status: "PAID",
      dueDate: "2026-11-01T00:00:00.000Z",
      paidAt: "2026-11-10T00:00:00.000Z"
    });

    // Test 3: SENT invoice due in the future (outstanding, not overdue)
    await createInvoice(alphaToken, {
      clientId: alphaClientA,
      amount: 80000,
      status: "SENT",
      dueDate: "2099-01-15T00:00:00.000Z"
    });

    // Test 4: Unpaid invoice with dueDate in the past (both outstanding and overdue)
    await createInvoice(alphaToken, {
      clientId: alphaClientB,
      amount: 120000,
      status: "OVERDUE",
      dueDate: "2025-05-01T00:00:00.000Z"
    });

    // Beta Agency invoice (must never leak into Alpha Studio)
    await createInvoice(betaToken, {
      clientId: betaClient,
      amount: 999900,
      status: "PAID",
      dueDate: "2026-11-05T00:00:00.000Z",
      paidAt: "2026-11-05T00:00:00.000Z"
    });

    // Full Alpha Studio overview
    const alphaRes = await request(app)
      .get("/dashboard/overview")
      .set("Authorization", `Bearer ${alphaToken}`);

    expect(alphaRes.status).toBe(200);
    expect(alphaRes.body.summary).toEqual({
      totalRevenue: 400000,
      paidInvoiceCount: 2,
      totalOutstanding: 200000,
      outstandingInvoiceCount: 2,
      overdueAmount: 120000,
      overdueCount: 1
    });
    expect(alphaRes.body.monthlyRevenue).toEqual([
      { year: 2026, month: 10, revenue: 150000, invoiceCount: 1 },
      { year: 2026, month: 11, revenue: 250000, invoiceCount: 1 }
    ]);
    expect(alphaRes.body.latePayingClients).toHaveLength(1);
    expect(alphaRes.body.latePayingClients[0]).toMatchObject({
      clientId: alphaClientB,
      clientName: "Globex",
      lateCount: 1,
      lateAmount: 250000,
      avgDaysLate: 9
    });

    // Test 5: Client filter (Alpha Client A only)
    const clientARes = await request(app)
      .get("/dashboard/overview")
      .query({ clientId: alphaClientA })
      .set("Authorization", `Bearer ${alphaToken}`);

    expect(clientARes.status).toBe(200);
    expect(clientARes.body.summary).toEqual({
      totalRevenue: 150000,
      paidInvoiceCount: 1,
      totalOutstanding: 80000,
      outstandingInvoiceCount: 1,
      overdueAmount: 0,
      overdueCount: 0
    });
    expect(clientARes.body.latePayingClients).toEqual([]);

    // Test 6: Date filter (November 2026 -> revenue uses paidAt, unpaid uses dueDate)
    const dateFilteredRes = await request(app)
      .get("/dashboard/overview")
      .query({ from: "2026-11-01", to: "2026-11-30" })
      .set("Authorization", `Bearer ${alphaToken}`);

    expect(dateFilteredRes.status).toBe(200);
    expect(dateFilteredRes.body.summary).toEqual({
      totalRevenue: 250000,
      paidInvoiceCount: 1,
      totalOutstanding: 0,
      outstandingInvoiceCount: 0,
      overdueAmount: 0,
      overdueCount: 0
    });
    expect(dateFilteredRes.body.monthlyRevenue).toEqual([
      { year: 2026, month: 11, revenue: 250000, invoiceCount: 1 }
    ]);

    // Test 7: Tenant isolation (Beta Agency only sees Beta's analytics)
    const betaRes = await request(app)
      .get("/dashboard/overview")
      .set("Authorization", `Bearer ${betaToken}`);

    expect(betaRes.status).toBe(200);
    expect(betaRes.body.summary).toEqual({
      totalRevenue: 999900,
      paidInvoiceCount: 1,
      totalOutstanding: 0,
      outstandingInvoiceCount: 0,
      overdueAmount: 0,
      overdueCount: 0
    });
  });
});
