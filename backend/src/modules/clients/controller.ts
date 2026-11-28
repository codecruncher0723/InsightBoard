import { Request, Response, NextFunction } from "express";
import * as service from "./service";

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const client = await service.createClient(req.auth!.organizationId, req.body);

    res.status(201).json(client);
  } catch (error) {
    next(error);
  }
}

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    // Parsed and capped by validate(paginationSchema, "query")
    const query = (res.locals.query || req.query) as { page?: number; limit?: number };
    const page = Number(query?.page) || 1;
    const limit = Number(query?.limit) || 10;

    const result = await service.getClients(req.auth!.organizationId, page, limit);

    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function getOne(req: Request, res: Response, next: NextFunction) {
  try {
    const id = req.params.id as string;
    const client = await service.getClientById(req.auth!.organizationId, id);

    res.json(client);
  } catch (error) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const id = req.params.id as string;
    const client = await service.updateClient(
      req.auth!.organizationId,
      id,
      req.body
    );

    res.json(client);
  } catch (error) {
    next(error);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    const id = req.params.id as string;
    await service.deleteClient(req.auth!.organizationId, id);

    res.json({ message: "Client deleted successfully" });
  } catch (error) {
    next(error);
  }
}