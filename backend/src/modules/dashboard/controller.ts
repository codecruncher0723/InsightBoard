import { Request, Response, NextFunction } from "express";
import { getDashboard } from "./service";
import type { DashboardQuery } from "./schema";

export async function overview(req: Request, res: Response, next: NextFunction) {
  try {
    // Parsed by validate(dashboardQuerySchema, "query")
    const filters = res.locals.query as DashboardQuery;

    const result = await getDashboard(req.auth!.organizationId, filters);

    res.json(result);
  } catch (error) {
    next(error);
  }
}