import { parse } from "csv-parse/sync";
import { z } from "zod";
import { Client, Invoice } from "../../../models";
import { AppError } from "../../errors";
import { invoiceStatus, type InvoiceStatus } from "./schema";

const MAX_ROWS = 1000;
const REQUIRED_COLUMNS = ["clientEmail", "amount", "status", "dueDate"];

const csvDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .transform(value => new Date(value))
  .refine(date => !Number.isNaN(date.getTime()), "Invalid date");

const rowSchema = z.object({
  clientEmail: z.string().trim().toLowerCase().email(),
  amount: z.coerce.number().int().positive().safe(), // whole paise
  status: invoiceStatus,
  dueDate: csvDate,
  // An empty paidAt cell counts as "not provided"
  paidAt: z.preprocess(value => (value === "" ? undefined : value), csvDate.optional())
});

type NewInvoice = {
  organizationId: string;
  clientId: string;
  amount: number;
  status: InvoiceStatus;
  dueDate: Date;
  paidAt: Date | null;
};

export async function importInvoices(organizationId: string, buffer: Buffer) {
  let rows: Record<string, string>[];

  try {
    rows = parse(buffer, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      bom: true
    });
  } catch {
    throw new AppError(400, "Could not read the CSV file");
  }

  if (rows.length === 0) {
    throw new AppError(400, "The CSV has no data rows");
  }

  if (rows.length > MAX_ROWS) {
    throw new AppError(400, `A maximum of ${MAX_ROWS} rows is allowed per import`);
  }

  const missing = REQUIRED_COLUMNS.filter(column => !(column in rows[0]));

  if (missing.length > 0) {
    throw new AppError(400, `Missing columns: ${missing.join(", ")}`);
  }

  // One query for all clients of this organization only
  const clients = await Client.find({ organizationId }).select("email");
  const clientIdByEmail = new Map<string, string>();

  for (const client of clients) {
    if (client.email && !clientIdByEmail.has(client.email)) {
      clientIdByEmail.set(client.email, client._id.toString());
    }
  }

  const errors: { row: number; message: string }[] = [];
  const invoices: NewInvoice[] = [];

  for (let i = 0; i < rows.length; i++) {
    const rowNumber = i + 2; // row 1 is the header
    const parsed = rowSchema.safeParse(rows[i]);

    if (!parsed.success) {
      errors.push({
        row: rowNumber,
        message: parsed.error.issues
          .map(issue => `${issue.path.join(".")}: ${issue.message}`)
          .join("; ")
      });
      continue;
    }

    const { clientEmail, amount, status, dueDate, paidAt } = parsed.data;
    const clientId = clientIdByEmail.get(clientEmail);

    if (!clientId) {
      errors.push({
        row: rowNumber,
        message: "No client with this email in your organization"
      });
      continue;
    }

    invoices.push({
      organizationId,
      clientId,
      amount,
      status,
      dueDate,
      paidAt: status === "PAID" ? (paidAt ?? new Date()) : null
    });
  }

  if (invoices.length > 0) {
    await Invoice.insertMany(invoices);
  }

  return {
    total: rows.length,
    imported: invoices.length,
    failed: errors.length,
    errors
  };
}