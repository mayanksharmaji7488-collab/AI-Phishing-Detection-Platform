import { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import { z } from "zod";

import Scan from "../models/Scan.model";
import User from "../models/User.model";
import { hasPermission, PERMISSIONS } from "../constants/rbac";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const dashboardQuerySchema = z
  .object({
    range: z.enum(["7d", "30d", "90d"]).default("7d"),
  })
  .strict();

export async function getDashboardSummary(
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

    const queryValidation = dashboardQuerySchema.safeParse(req.query);
    if (!queryValidation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid dashboard range. Supported values: 7d, 30d, 90d.",
      });
      return;
    }

    const { range } = queryValidation.data;
    const days = range === "90d" ? 90 : range === "30d" ? 30 : 7;

    const canReadGlobal = hasPermission(
      req.authUser.role,
      PERMISSIONS.DASHBOARD_READ_GLOBAL
    );

    const scopeMatch: Record<string, unknown> = canReadGlobal
      ? {}
      : { userId: new mongoose.Types.ObjectId(req.authUser.id) };

    // Use UTC boundaries consistently to match MongoDB $dateToString (%Y-%m-%d UTC).
    const startDate = new Date();
    startDate.setUTCHours(0, 0, 0, 0);
    startDate.setUTCDate(startDate.getUTCDate() - (days - 1));

    const [
      totalScans,
      safeScans,
      suspiciousScans,
      phishingScans,
      weeklyAgg,
      recentScans,
      userCounts,
    ] = await Promise.all([
      Scan.countDocuments(scopeMatch),
      Scan.countDocuments({ ...scopeMatch, classification: "Safe" }),
      Scan.countDocuments({ ...scopeMatch, classification: "Suspicious" }),
      Scan.countDocuments({
        ...scopeMatch,
        classification: { $in: ["Malicious", "Phishing"] },
      }),
      Scan.aggregate<{ _id: string; scans: number }>([
        {
          $match: {
            ...scopeMatch,
            createdAt: { $gte: startDate },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
            },
            scans: { $sum: 1 },
          },
        },
      ]),
      Scan.find(scopeMatch)
        .select(
          "_id userId type target riskScore riskLevel classification createdAt"
        )
        .populate(
          canReadGlobal
            ? { path: "userId", select: "name email" }
            : { path: "userId", select: "_id" }
        )
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      canReadGlobal
        ? Promise.all([
            User.countDocuments({}),
            User.countDocuments({ status: "active" }),
          ])
        : Promise.resolve(null),
    ]);

    const threatsDetected = suspiciousScans + phishingScans;
    const detectionRate =
      totalScans > 0
        ? Number(((threatsDetected / totalScans) * 100).toFixed(1))
        : 0;

    const weeklyMap = new Map(weeklyAgg.map((d) => [d._id, d.scans]));
    const weeklyActivity: Array<{
      day: string;
      label: string;
      date: string;
      scans: number;
    }> = [];

    for (let i = 0; i < days; i++) {
      const date = new Date(startDate);
      date.setUTCDate(startDate.getUTCDate() + i);
      const iso = date.toISOString().slice(0, 10);
      const monthLabel = MONTH_NAMES[date.getUTCMonth()];
      const dayNum = date.getUTCDate();
      weeklyActivity.push({
        day: DAY_NAMES[date.getUTCDay()],
        label: days === 7 ? DAY_NAMES[date.getUTCDay()] : `${monthLabel} ${dayNum}`,
        date: iso,
        scans: weeklyMap.get(iso) ?? 0,
      });
    }

    const threatDistribution = [
      {
        name: "Safe",
        count: safeScans,
        value: totalScans > 0 ? Math.round((safeScans / totalScans) * 100) : 0,
      },
      {
        name: "Suspicious",
        count: suspiciousScans,
        value:
          totalScans > 0
            ? Math.round((suspiciousScans / totalScans) * 100)
            : 0,
      },
      {
        name: "Malicious",
        count: phishingScans,
        value:
          totalScans > 0 ? Math.round((phishingScans / totalScans) * 100) : 0,
      },
    ];

    res.status(200).json({
      success: true,
      scope: canReadGlobal ? "global" : "personal",
      range,
      stats: {
        totalScans,
        safeScans,
        suspiciousScans,
        maliciousScans: phishingScans,
        threatsDetected,
        detectionRate,
        ...(userCounts
          ? {
              totalUsers: userCounts[0],
              activeUsers: userCounts[1],
            }
          : {}),
      },
      weeklyActivity,
      threatDistribution,
      recentScans,
    });
  } catch (error) {
    next(error);
  }
}
