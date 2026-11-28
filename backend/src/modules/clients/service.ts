import { Client, Project, Invoice } from "../../../models";
import { AppError } from "../../errors";
import type { CreateClientInput, UpdateClientInput } from "./schema";

export async function createClient(
  organizationId: string,
  input: CreateClientInput
) {
  return Client.create({
    organizationId,
    name: input.name,
    email: input.email || null
  });
}

export async function getClients(
  organizationId: string,
  page: number,
  limit: number
) {
  const filter = { organizationId };

  const [clients, total] = await Promise.all([
    Client.find(filter)
      .sort({ _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),

    Client.countDocuments(filter)
  ]);

  return {
    clients,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  };
}

export async function getClientById(
  organizationId: string,
  clientId: string
) {
  const client = await Client.findOne({ _id: clientId, organizationId });
  if (!client) {
    throw new AppError(404, "Client not found");
  }
  return client;
}

export async function updateClient(
  organizationId: string,
  clientId: string,
  input: UpdateClientInput
) {
  // An empty string means "clear the email"
  const update = {
    ...input,
    ...(input.email === "" && { email: null })
  };

  const client = await Client.findOneAndUpdate(
    { _id: clientId, organizationId },
    update,
    { new: true, runValidators: true }
  );

  if (!client) {
    throw new AppError(404, "Client not found");
  }

  return client;
}

export async function deleteClient(
  organizationId: string,
  clientId: string
) {
  const [hasInvoices, hasProjects] = await Promise.all([
    Invoice.exists({ organizationId, clientId }),
    Project.exists({ organizationId, clientId })
  ]);

  if (hasInvoices || hasProjects) {
    throw new AppError(409, "Client has projects or invoices and cannot be deleted");
  }

  const client = await Client.findOneAndDelete({ _id: clientId, organizationId });

  if (!client) {
    throw new AppError(404, "Client not found");
  }
}