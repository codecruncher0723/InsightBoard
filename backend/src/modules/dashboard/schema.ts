import { z } from "zod";

// An empty query value (e.g. ?clientId=) counts as "not provided"
const emptyToUndefined = (value: unknown) => (value === "" ? undefined : value);

const day = z.preprocess(emptyToUndefined, z.string().date().optional()); // YYYY-MM-DD

export const dashboardQuerySchema = z
  .object({
    from: day,
    to: day,
    clientId: z.preprocess(
      emptyToUndefined,
      z.string().regex(/^[a-f\d]{24}$/i, "Invalid id").optional()
    )
  })
  .refine(data => !data.from || !data.to || data.from <= data.to, {
    message: "From date must be on or before To date",
    path: ["from"]
  });

export type DashboardQuery = z.infer<typeof dashboardQuerySchema>;