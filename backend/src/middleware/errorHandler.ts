import { Request, Response, NextFunction } from "express";
import { AppError } from "../errors";

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  // Expected errors thrown on purpose, e.g. throw new AppError(409, "Email already registered")
  if (error instanceof AppError) {
    return res.status(error.statusCode).json({ message: error.message });
  }

  // Two signups with the same email at the same time: the unique index rejects the second
  if (typeof error === "object" && error !== null && (error as { code?: number }).code === 11000) {
    return res.status(409).json({ message: "Email already registered" });
  }

  // Only unexpected errors get logged
  console.error(error);
  return res.status(500).json({ message: "Internal server error" });
}