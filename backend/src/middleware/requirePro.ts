import { Request, Response, NextFunction } from "express";
import {Organization} from "../../models/index";

export async function requirePro(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const organization = await Organization.findById(
      req.auth!.organizationId
    );

    if (!organization) {
      return res.status(404).json({
        message: "Organization not found"
      });
    }

    if (organization.plan !== "PRO") {
      return res.status(403).json({
        message: "PRO plan required"
      });
    }

    next();
  } catch (error) {
    next(error);
  }
}