import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import Scan from "../models/Scan.model";
import User from "../models/User.model";
import { hasPermission, PERMISSIONS } from "../constants/rbac";

const searchQuerySchema = z
  .object({
    q: z
      .string()
      .trim()
      .min(2, "Search query must be at least 2 characters.")
      .max(100, "Search query must not exceed 100 characters."),
  })
  .strict();

export async function globalSearch(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.authUser) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    const validation = searchQuerySchema.safeParse(req.query);
    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid search query.",
        errors: validation.error.flatten(),
      });
      return;
    }

    const escaped = validation.data.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");

    const canReadAllScans = hasPermission(
      req.authUser.role,
      PERMISSIONS.SCAN_READ_ALL
    );
    const canReadUsers = hasPermission(
      req.authUser.role,
      PERMISSIONS.USERS_READ_ALL
    );

    const scanFilter: Record<string, unknown> = {
      target: regex,
    };
    if (!canReadAllScans) {
      scanFilter.userId = req.authUser.id;
    }

    const [scans, users] = await Promise.all([
      Scan.find(scanFilter)
        .select("_id type target riskLevel classification createdAt")
        .sort({ createdAt: -1 })
        .limit(canReadUsers ? 5 : 8)
        .lean(),
      canReadUsers
        ? User.find({
            $or: [{ name: regex }, { email: regex }],
          })
            .select("_id name email role status")
            .sort({ createdAt: -1 })
            .limit(5)
            .lean()
        : Promise.resolve([]),
    ]);

    res.status(200).json({
      success: true,
      query: validation.data.q,
      results: {
        scans,
        users,
      },
    });
  } catch (error) {
    next(error);
  }
}
