import type { Request } from "express";
import type { ClientSession } from "mongoose";
import AuditLog, { type AuditOutcome } from "../models/AuditLog.model";

export interface RecordAuditParams {
  req?: Request;
  actorId?: string;
  actorEmail?: string;
  actorRole?: string;
  action: string;
  targetType: string;
  targetId?: string;
  outcome: AuditOutcome;
  details?: Record<string, unknown>;
  session?: ClientSession;
}

const SENSITIVE_KEYS = new Set([
  "password",
  "passwordhash",
  "token",
  "authorization",
  "secret",
  "jwt",
]);

function sanitizeDetails(
  details?: Record<string, unknown>
): Record<string, unknown> | undefined {
  if (!details) return undefined;

  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(details)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      continue;
    }
    clean[key] = value;
  }
  return clean;
}

export async function recordAuditLog(
  params: RecordAuditParams
): Promise<void> {
  try {
    const actorId = params.actorId ?? params.req?.authUser?.id;
    const actorEmail = params.actorEmail ?? params.req?.authUser?.email;
    const actorRole = params.actorRole ?? params.req?.authUser?.role;
    const ipAddress = params.req?.ip;

    const doc = {
      actorId,
      actorEmail,
      actorRole,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      outcome: params.outcome,
      details: sanitizeDetails(params.details),
      ipAddress,
    };

    if (params.session) {
      await AuditLog.create([doc], { session: params.session });
    } else {
      await AuditLog.create(doc);
    }
  } catch (err) {
    // Do not break application flow if audit persistence fails outside a transaction.
    if (params.session) {
      throw err;
    }
    console.error(
      "Audit log error:",
      err instanceof Error ? err.message : "Unknown error"
    );
  }
}
