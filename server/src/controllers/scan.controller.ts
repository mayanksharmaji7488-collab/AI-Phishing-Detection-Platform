import { Request, Response, NextFunction } from "express";
import { z } from "zod";

import Scan from "../models/Scan.model";
import { hasPermission, PERMISSIONS } from "../constants/rbac";
import { recordAuditLog } from "../utils/audit";
import { createUserNotification } from "../utils/notification";
import { analyzeUrl, UrlValidationError } from "../detection/urlAnalyzer";
import { analyzeEmail } from "../detection/emailAnalyzer";
import {
  emailScanSchema,
  urlScanSchema,
} from "../validators/scan.validator";

const listScansSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    type: z.enum(["url", "email"]).optional(),
    riskLevel: z.enum(["Low", "Medium", "High"]).optional(),
    search: z.string().trim().max(120).optional(),
  })
  .strict();

const scanIdSchema = z
  .object({
    id: z.string().regex(/^[a-fA-F0-9]{24}$/, "Invalid scan ID."),
  })
  .strict();

export async function listScans(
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

    const validation = listScansSchema.safeParse(req.query);
    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid query parameters.",
        errors: validation.error.flatten(),
      });
      return;
    }

    const { page, limit, type, riskLevel, search } = validation.data;
    const canReadAll = hasPermission(
      req.authUser.role,
      PERMISSIONS.SCAN_READ_ALL
    );

    const filter: Record<string, unknown> = {};
    if (!canReadAll) {
      filter.userId = req.authUser.id;
    }
    if (type) filter.type = type;
    if (riskLevel) filter.riskLevel = riskLevel;
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.target = new RegExp(escaped, "i");
    }

    const skip = (page - 1) * limit;

    const query = Scan.find(filter)
      .select(
        "_id userId type target normalizedTarget riskScore riskLevel classification summary reasons indicators processingStatus metadata createdAt"
      )
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit);

    if (canReadAll) {
      query.populate("userId", "name email role");
    }

    const [scans, total] = await Promise.all([
      query.lean(),
      Scan.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      scope: canReadAll ? "global" : "personal",
      scans,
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

export async function getScanById(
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

    const validation = scanIdSchema.safeParse(req.params);
    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid scan ID.",
      });
      return;
    }

    const canReadAll = hasPermission(
      req.authUser.role,
      PERMISSIONS.SCAN_READ_ALL
    );

    const scan = await Scan.findById(validation.data.id)
      .select(
        "_id userId type target normalizedTarget riskScore riskLevel classification summary reasons indicators processingStatus metadata createdAt updatedAt"
      )
      .lean();

    if (!scan) {
      res.status(404).json({
        success: false,
        message: "Scan record not found.",
      });
      return;
    }

    if (!canReadAll && scan.userId.toString() !== req.authUser.id) {
      void recordAuditLog({
        req,
        action: "UNAUTHORIZED_ACCESS_ATTEMPT",
        targetType: "Scan",
        targetId: validation.data.id,
        outcome: "denied",
        details: { reason: "Attempted to access another user's scan record" },
      });

      res.status(403).json({
        success: false,
        message: "You do not have permission to access this resource.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      scan,
    });
  } catch (error) {
    next(error);
  }
}

export async function exportScans(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const scans = await Scan.find({})
      .select(
        "_id userId type target riskScore riskLevel classification summary createdAt"
      )
      .populate("userId", "name email role")
      .sort({ createdAt: -1 })
      .limit(1000)
      .lean();

    await recordAuditLog({
      req,
      action: "COLLECTIVE_SCANS_EXPORTED",
      targetType: "Scan",
      outcome: "success",
      details: { count: scans.length, format: req.query.format === "csv" ? "csv" : "json" },
    });

    if (req.query.format === "csv") {
      const sanitizeCsvCell = (value: unknown): string => {
        const str = String(value ?? "");
        const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
        return `"${neutralized.replace(/"/g, '""')}"`;
      };

      const header = "id,type,target,riskScore,riskLevel,classification,createdAt\n";
      const rows = scans
        .map((s) => {
          return `${s._id},${s.type},${sanitizeCsvCell(s.target)},${s.riskScore},${s.riskLevel},${s.classification},${new Date(s.createdAt).toISOString()}`;
        })
        .join("\n");

      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="sclaria-scan-report.csv"'
      );
      res.status(200).send(header + rows);
      return;
    }

    res.status(200).json({
      success: true,
      exportedAt: new Date().toISOString(),
      total: scans.length,
      scans,
    });
  } catch (error) {
    next(error);
  }
}

export async function scanUrl(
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

    const validation = urlScanSchema.safeParse(req.body);
    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid URL scan request.",
        errors: validation.error.flatten(),
      });
      return;
    }

    let result;
    try {
      result = analyzeUrl(validation.data.url);
    } catch (err) {
      if (err instanceof UrlValidationError) {
        res.status(400).json({
          success: false,
          message: err.message,
        });
        return;
      }
      throw err;
    }

    const created = await Scan.create({
      userId: req.authUser.id,
      type: "url",
      target: result.originalUrl.slice(0, 2048),
      normalizedTarget: result.normalizedUrl.slice(0, 2048),
      riskScore: result.riskScore,
      riskLevel: result.riskLevel,
      classification: result.classification,
      summary: result.reasons[0]?.slice(0, 500),
      reasons: result.reasons,
      indicators: result.indicators,
      processingStatus: "completed",
      metadata: {
        protocol: result.protocol,
        hostname: result.hostname,
        domain: result.domain,
        isHttps: result.isHttps,
      },
    });

    const scanId = created._id.toString();

    const urlNotifType =
      result.classification === "Malicious"
        ? "malicious_url"
        : result.classification === "Suspicious"
          ? "suspicious_url"
          : "scan_completed";

    void createUserNotification({
      userId: req.authUser.id,
      type: urlNotifType,
      title: `URL Scan: ${result.classification}`,
      message: `${result.hostname} scored ${result.riskScore}/100 (${result.riskLevel} Risk).`,
      link: "/history",
      eventKey: `scan:${scanId}`,
    });

    res.status(201).json({
      success: true,
      scanId,
      result,
    });
  } catch (error) {
    next(error);
  }
}

export async function scanEmail(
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

    const validation = emailScanSchema.safeParse(req.body);
    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid email analysis request.",
        errors: validation.error.flatten(),
      });
      return;
    }

    const { sender, replyTo, subject, body, headers } = validation.data;
    const result = analyzeEmail({
      sender,
      replyTo: replyTo || undefined,
      subject,
      body,
      headers: headers || undefined,
    });

    // Store a safely redacted/summarized target; avoid storing raw email body.
    const safeTarget = `${result.senderAnalysis.senderAddress} — ${subject.slice(0, 180)}`;

    const created = await Scan.create({
      userId: req.authUser.id,
      type: "email",
      target: safeTarget,
      riskScore: result.riskScore,
      riskLevel: result.riskLevel,
      classification: result.classification,
      summary: result.reasons[0]?.slice(0, 500),
      reasons: result.reasons,
      indicators: result.indicators,
      processingStatus: "completed",
      metadata: {
        senderAnalysis: result.senderAnalysis,
        extractedUrls: result.extractedUrls,
      },
    });

    const scanId = created._id.toString();

    const emailNotifType =
      result.classification === "Malicious"
        ? "malicious_email"
        : result.classification === "Suspicious"
          ? "suspicious_email"
          : "scan_completed";

    void createUserNotification({
      userId: req.authUser.id,
      type: emailNotifType,
      title: `Email Analysis: ${result.classification}`,
      message: `Email from ${result.senderAnalysis.senderDomain || "sender"} scored ${result.riskScore}/100 (${result.riskLevel} Risk).`,
      link: "/history",
      eventKey: `scan:${scanId}`,
    });

    res.status(201).json({
      success: true,
      scanId,
      result,
    });
  } catch (error) {
    next(error);
  }
}
