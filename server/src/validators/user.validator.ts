
import { z } from "zod";

export const listUsersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  role: z.enum(["Admin", "Analyst", "User"]).optional(),
  status: z.enum(["active", "disabled"]).optional(),
  search: z.string().trim().max(100).optional(),
}).strict();

export const userIdSchema = z.object({
  id: z.string().regex(/^[a-fA-F0-9]{24}$/, "Invalid user ID."),
}).strict();
