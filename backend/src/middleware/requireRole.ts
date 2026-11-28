import { Request, Response, NextFunction } from "express";
import { AppError } from "../errors";

type Role = "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";

export function requireRole(...allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      return next(new AppError(401, "Authentication required"));
    }

    if (!allowedRoles.includes(req.auth.role)) {
      return next(new AppError(403, "Insufficient permissions"));
    }

    next();
  };
}