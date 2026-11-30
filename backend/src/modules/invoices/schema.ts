import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
export const invoiceStatus = z.enum(["DRAFT", "SENT", "PAID", "OVERDUE"]);
export type InvoiceStatus = z.infer<typeof invoiceStatus>;
const amount = z.number().int().positive().safe(); // whole paise

export const createInvoiceSchema = z.object({
  clientId: objectId,
  amount,
  status: invoiceStatus.default("DRAFT"),
  dueDate: z.coerce.date(),
  paidAt: z.coerce.date().optional()
});

// No defaults here, so updating one field never resets another
export const updateInvoiceSchema = z.object({
  amount,
  status: invoiceStatus,
  dueDate: z.coerce.date(),
  paidAt: z.coerce.date()
}).partial();

export const invoiceListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  status: invoiceStatus.optional()
});

export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
export type UpdateInvoiceInput = z.infer<typeof updateInvoiceSchema>;
export type InvoiceListQueryInput = z.infer<typeof invoiceListQuerySchema>;