import { Client, Invoice } from "../../../models";
import { AppError } from "../../errors";
import type { CreateInvoiceInput, UpdateInvoiceInput } from "./schema";

export async function createInvoice(
  organizationId: string,
  input: CreateInvoiceInput
) {
  // The client must belong to the same organization
  const clientExists = await Client.exists({
    _id: input.clientId,
    organizationId
  });

  if (!clientExists) {
    throw new AppError(404, "Client not found");
  }

  return Invoice.create({
    organizationId,
    clientId: input.clientId,
    amount: input.amount,
    status: input.status,
    dueDate: input.dueDate,
    paidAt: input.status === "PAID" ? (input.paidAt ?? new Date()) : null
  });
}

export async function getInvoices(
  organizationId: string,
  page: number,
  limit: number,
  status?: string
) {
  const filter: Record<string, unknown> = { organizationId };

  if (status) {
    filter.status = status;
  }

  const [invoices, total] = await Promise.all([
    Invoice.find(filter)
      .populate("clientId", "name email")
      .sort({ dueDate: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit),

    Invoice.countDocuments(filter)
  ]);

  return {
    invoices,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  };
}

export async function getInvoiceById(
  organizationId: string,
  invoiceId: string
) {
  const invoice = await Invoice.findOne({
    _id: invoiceId,
    organizationId
  }).populate("clientId", "name email");

  if (!invoice) {
    throw new AppError(404, "Invoice not found");
  }

  return invoice;
}

export async function updateInvoice(
  organizationId: string,
  invoiceId: string,
  input: UpdateInvoiceInput
) {
  const existing = await Invoice.findOne({ _id: invoiceId, organizationId });

  if (!existing) {
    throw new AppError(404, "Invoice not found");
  }

  const status = input.status ?? existing.status;

  const paidAt =
    status === "PAID" ? (input.paidAt ?? existing.paidAt ?? new Date()) : null;

  const invoice = await Invoice.findOneAndUpdate(
    { _id: invoiceId, organizationId },
    { ...input, paidAt },
    { new: true, runValidators: true }
  ).populate("clientId", "name email");

  if (!invoice) {
    throw new AppError(404, "Invoice not found");
  }

  return invoice;
}

export async function deleteInvoice(
  organizationId: string,
  invoiceId: string
) {
  const invoice = await Invoice.findOneAndDelete({
    _id: invoiceId,
    organizationId
  });

  if (!invoice) {
    throw new AppError(404, "Invoice not found");
  }
}