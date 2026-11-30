import { Request, Response, NextFunction } from "express";
import multer from "multer";
import { AppError } from "../errors";

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  // Expected errors, e.g. throw new AppError(404, "Client not found")
  if (error instanceof AppError) {
    return res.status(error.statusCode).json({ message: error.message });
  }

  // File upload problems (for example a CSV over the size limit)
  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      message: error.code === "LIMIT_FILE_SIZE" ? "File too large (max 2 MB)" : error.message
    });
  }

  // Duplicate unique key, e.g. two signups with the same email at the same moment
  if (typeof error === "object" && error !== null && (error as { code?: number }).code === 11000) {
    return res.status(409).json({ message: "Email already registered" });
  }

  // Bad data that got past Zod, e.g. an invalid id or a value Mongoose rejects
  if (error instanceof Error && (error.name === "CastError" || error.name === "ValidationError")) {
    return res.status(400).json({ message: "Invalid request data" });
  }

  // Only unexpected errors get logged
  console.error(error);
  return res.status(500).json({ message: "Internal server error" });
}