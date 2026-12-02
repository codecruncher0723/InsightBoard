import { Request, Response, NextFunction } from "express";
import {
  generateSummaryForOrganization,
  getSummaryForOrganization
} from "./service";
import { getPreviousMonthKey } from "./metrics";

function getRequestedMonth(req: Request) {
  const value = req.query.month;

  if (value === undefined) {
    return getPreviousMonthKey();
  }

  if (typeof value !== "string") {
    throw new Error("Invalid month");
  }

  return value;
}

export async function getMonthlySummary(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const month = getRequestedMonth(req);

    const summary = await getSummaryForOrganization(
      req.auth!.organizationId,
      month
    );

    if (!summary) {
      return res.json({
        month,
        status: "NOT_GENERATED",
        summaryText: null
      });
    }

    return res.json(summary);
  } catch (error) {
    next(error);
  }
}

export async function generateMonthlySummary(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const month = getRequestedMonth(req);

    const summary = await generateSummaryForOrganization(
      req.auth!.organizationId,
      month
    );

    if (summary?.status === "PROCESSING") {
      return res.status(202).json({
        month,
        status: "PROCESSING",
        message: "Summary generation is already in progress"
      });
    }

    return res.json(summary);
  } catch (error) {
    next(error);
  }
}