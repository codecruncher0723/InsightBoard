import { Request, Response, NextFunction } from "express";
import { signup, login } from "./service";

export async function signupController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await signup(req.body);

    res.status(201).json({
      message: "Account created successfully",
      ...result
    });
  } catch (error) {
    next(error);
  }
}

export async function loginController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await login(req.body);

    res.status(200).json({
      message: "Login successful",
      ...result
    });
  } catch (error) {
    next(error);
  }
}

export function meController(req: Request, res: Response) {
  res.status(200).json({
    user: req.auth
  });
}