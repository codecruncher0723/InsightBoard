import { Request, Response, NextFunction } from "express";
import { ZodType } from "zod";

type ValidationTarget = "body" | "query" | "params";

export function validate(schema: ZodType, target: ValidationTarget = "body") {
  return (req: Request, res: Response, next: NextFunction) => {
    const dataToValidate = target === "body" ? (req.body ?? {}) : req[target];
    const result = schema.safeParse(dataToValidate);

    if (!result.success) {
      return res.status(400).json({
        message: "Validation failed",
        errors: result.error.issues.map(issue => ({
          field: issue.path.join("."),
          message: issue.message
        }))
      });
    }

    if (target === "query") {
      res.locals.query = result.data;
    } else if (target === "params") {
      res.locals.params = result.data;
    } else {
      req.body = result.data;
    }

    next();
  };
}