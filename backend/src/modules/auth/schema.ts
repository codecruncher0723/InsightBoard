import { z } from "zod";

const email = z.string().trim().toLowerCase().max(254).email();

export const signupSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email,
  password: z.string().min(8).max(72),
  organizationName: z.string().trim().min(2).max(100)
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(72)
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;