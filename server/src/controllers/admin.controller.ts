import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import AuditLog from "../models/AuditLog.model";

const listAuditLogsSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    outcome: z.enum(["success", "denied"]).optional(),
    action: z.string().trim().max(100).optional(),
  })
  .strict();

export async function listAuditLogs(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const validation = listAuditLogsSchema.safeParse(req.query);
    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid query parameters.",
        errors: validation.error.flatten(),
      });
      return;
    }

    const { page, limit, outcome, action } = validation.data;
    const filter: Record<string, unknown> = {};
    if (outcome) filter.outcome = outcome;
    if (action) filter.action = action;

    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
}
