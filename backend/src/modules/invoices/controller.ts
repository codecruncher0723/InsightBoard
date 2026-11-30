import { Request, Response, NextFunction } from "express";
import * as service from "./service";

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const invoice = await service.createInvoice(req.auth!.organizationId, req.body);

    res.status(201).json(invoice);
  } catch (error) {
    next(error);
  }
}

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    // Parsed and capped by validate(invoiceListQuerySchema, "query")
    const query = (res.locals.query || req.query) as {
      page?: number;
      limit?: number;
      status?: string;
    };
    const page = Number(query?.page) || 1;
    const limit = Number(query?.limit) || 10;
    const status = query?.status;

    const result = await service.getInvoices(
      req.auth!.organizationId,
      page,
      limit,
      status
    );

    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function getOne(req: Request, res: Response, next: NextFunction) {
  try {
    const id = req.params.id as string;
    const invoice = await service.getInvoiceById(req.auth!.organizationId, id);

    res.json(invoice);
  } catch (error) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const id = req.params.id as string;
    const invoice = await service.updateInvoice(
      req.auth!.organizationId,
      id,
      req.body
    );

    res.json(invoice);
  } catch (error) {
    next(error);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    const id = req.params.id as string;
    await service.deleteInvoice(req.auth!.organizationId, id);

    res.json({ message: "Invoice deleted successfully" });
  } catch (error) {
    next(error);
  }
}
