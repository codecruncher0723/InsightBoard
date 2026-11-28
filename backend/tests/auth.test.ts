import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import request from "supertest";
import express from "express";
import authRoutes from "../src/modules/auth/routes";
import { authenticate } from "../src/middleware/auth";
import { errorHandler } from "../src/middleware/errorHandler";

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret-key-123";

let replicaSet: MongoMemoryReplSet;

const testApp = express();

testApp.use(express.json());
testApp.use("/auth", authRoutes);

testApp.get("/test/tenant", authenticate, (req, res) => {
  res.json({
    organizationId: req.auth?.organizationId
  });
});

testApp.use(errorHandler);

beforeAll(async () => {
  replicaSet = await MongoMemoryReplSet.create({
    replSet: {
      count: 1
    }
  });

  await mongoose.connect(replicaSet.getUri());
}, 60000);

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  await replicaSet.stop();
}, 60000);

describe("Authentication and tenant context", () => {
  it("creates separate tenant contexts for separate organizations", async () => {
    const alpha = await request(testApp)
      .post("/auth/signup")
      .send({
        name: "Alpha Owner",
        email: "alpha@test.com",
        password: "Password123!",
        organizationName: "Alpha Studio"
      });

    const beta = await request(testApp)
      .post("/auth/signup")
      .send({
        name: "Beta Owner",
        email: "beta@test.com",
        password: "Password123!",
        organizationName: "Beta Agency"
      });

    expect(alpha.status).toBe(201);
    expect(beta.status).toBe(201);

    const alphaContext = await request(testApp)
      .get("/test/tenant")
      .set("Authorization", `Bearer ${alpha.body.token}`);

    const betaContext = await request(testApp)
      .get("/test/tenant")
      .set("Authorization", `Bearer ${beta.body.token}`);

    expect(alphaContext.status).toBe(200);
    expect(betaContext.status).toBe(200);

    expect(alphaContext.body.organizationId).not.toBe(
      betaContext.body.organizationId
    );
  });

  it("rejects requests without a token", async () => {
    const response = await request(testApp)
      .get("/test/tenant");

    expect(response.status).toBe(401);
  });

  it("rejects invalid tokens", async () => {
    const response = await request(testApp)
      .get("/test/tenant")
      .set("Authorization", "Bearer invalid-token");

    expect(response.status).toBe(401);
  });

  it("rejects duplicate email registration", async () => {
    await request(testApp)
      .post("/auth/signup")
      .send({
        name: "Alpha Owner",
        email: "duplicate@test.com",
        password: "Password123!",
        organizationName: "Alpha Studio"
      });

    const duplicate = await request(testApp)
      .post("/auth/signup")
      .send({
        name: "Another Owner",
        email: "duplicate@test.com",
        password: "Password123!",
        organizationName: "Another Studio"
      });

    expect(duplicate.status).toBe(409);
  });
});