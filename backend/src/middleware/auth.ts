import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET!;

if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET is missing");
}

type AuthPayload = {
  userId: string;
  organizationId: string;
  role: "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";
};

export function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const authorization = req.headers.authorization;

  if (!authorization || !authorization.startsWith("Bearer ")) {
    return res.status(401).json({
      message: "Authentication required"
    });
  }

  const token = authorization.split(" ")[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;

    const validRoles = ["OWNER", "ADMIN", "MEMBER", "VIEWER"];

    if (
      typeof decoded !== "object" ||
      !decoded ||
      typeof decoded.userId !== "string" ||
      typeof decoded.organizationId !== "string" ||
      !validRoles.includes(decoded.role)
    ) {
      return res.status(401).json({
        message: "Invalid token"
      });
    }

    req.auth = {
      userId: decoded.userId,
      organizationId: decoded.organizationId,
      role: decoded.role
    };

    next();
  } catch {
    return res.status(401).json({
      message: "Invalid or expired token"
    });
  }
}