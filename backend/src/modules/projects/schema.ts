import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
const projectStatus = z.enum(["ACTIVE", "COMPLETED", "ON_HOLD"]);

export const createProjectSchema = z.object({
  clientId: objectId,
  name: z.string().trim().min(2).max(100),
  status: projectStatus.default("ACTIVE")
});

// No defaults here, so updating one field never resets another
export const updateProjectSchema = z.object({
  name: z.string().trim().min(2).max(100),
  status: projectStatus
}).partial();

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;