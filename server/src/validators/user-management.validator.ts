import { z } from "zod";

export const updateUserRoleSchema = z.object({
  role: z.enum(["User", "Analyst"]),
}).strict();

export const updateUserStatusSchema = z.object({
  status: z.enum(["active", "disabled"]),
}).strict();