import { Request, Response, NextFunction } from "express";
import { importInvoices } from "./importService";

export async function importCsv(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "CSV file required"
      });
    }

    const result = await importInvoices(
      req.auth!.organizationId,
      req.file.buffer
    );

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}