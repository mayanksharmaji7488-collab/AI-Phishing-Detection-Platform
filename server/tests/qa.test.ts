process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/sclaria_isolated_test";
process.env.JWT_SECRET =
  "test-only-jwt-secret-key-at-least-32-characters-long";
process.env.JWT_EXPIRES_IN = "1h";
process.env.CLIENT_ORIGIN = "http://localhost:5173";

import { describe, it, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import jwt from "jsonwebtoken";

import app from "../src/app";
import { env } from "../src/config/env";
import User, { type UserRole } from "../src/models/User.model";
import Scan from "../src/models/Scan.model";
import AuditLog from "../src/models/AuditLog.model";
import { analyzeUrl } from "../src/detection/urlAnalyzer";
import { analyzeEmail } from "../src/detection/emailAnalyzer";

const ADMIN_ID = "507f1f77bcf86cd799439011";
const DISABLED_USER_ID = "507f1f77bcf86cd799439019";
const MISSING_OID = "507f1f77bcf86cd799439999";

function signToken(userId: string, expiresIn: jwt.SignOptions["expiresIn"] = "1h"): string {
  return jwt.sign({ sub: userId }, env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn,
  });
}

function createQueryStub<T>(data: T) {
  const query = {
    select() {
      return query;
    },
    populate() {
      return query;
    },
    sort() {
      return query;
    },
    skip() {
      return query;
    },
    limit() {
      return query;
    },
    lean() {
      return Promise.resolve(data);
    },
    then(
      onFulfilled?: (val: T) => unknown,
      onRejected?: (err: unknown) => unknown
    ) {
      return Promise.resolve(data).then(onFulfilled, onRejected);
    },
  };
  return query;
}

describe("Step 15 Final QA & Security Hardening Suite", () => {
  let server: http.Server;
  let baseUrl = "";
  let scans: Array<Record<string, unknown>> = [];

  const usersById: Record<
    string,
    { _id: string; name: string; email: string; role: UserRole; status: string }
  > = {
    [ADMIN_ID]: {
      _id: ADMIN_ID,
      name: "Admin",
      email: "admin@sclaria.test",
      role: "Admin",
      status: "active",
    },
    [DISABLED_USER_ID]: {
      _id: DISABLED_USER_ID,
      name: "Disabled User",
      email: "disabled@sclaria.test",
      role: "User",
      status: "disabled",
    },
  };

  before(async () => {
    (User as unknown as Record<string, unknown>).findById = (id: string) =>
      createQueryStub(usersById[id] ?? null);

    (Scan as unknown as Record<string, unknown>).findById = (id: string) =>
      createQueryStub(scans.find((s) => s._id === id) ?? null);

    (Scan as unknown as Record<string, unknown>).find = () =>
      createQueryStub(scans);

    (AuditLog as unknown as Record<string, unknown>).create = async () => [];

    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve());
    });
    const addr = server.address();
    if (addr && typeof addr === "object") {
      baseUrl = `http://127.0.0.1:${addr.port}`;
    }
  });

  after(async () => {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  });

  beforeEach(() => {
    scans = [
      {
        _id: "607f1f77bcf86cd799439201",
        userId: ADMIN_ID,
        type: "url",
        target: "=cmd|'/C calc'!A0",
        riskScore: 10,
        riskLevel: "Low",
        classification: "Safe",
        createdAt: new Date("2026-03-01T00:00:00Z"),
      },
    ];
  });

  it("blocks disabled accounts and rejects invalid/expired JWTs with 401 JSON", async () => {
    const disabledRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${signToken(DISABLED_USER_ID)}` },
    });
    assert.equal(disabledRes.status, 401);

    const invalidJwt = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: "Bearer invalid.jwt.token" },
    });
    assert.equal(invalidJwt.status, 401);

    const expiredJwt = jwt.sign(
      { sub: ADMIN_ID, exp: Math.floor(Date.now() / 1000) - 60 },
      env.JWT_SECRET,
      { algorithm: "HS256" }
    );
    const expiredRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${expiredJwt}` },
    });
    assert.equal(expiredRes.status, 401);
  });

  it("returns 400 for invalid ObjectIds and 404 for missing user/scan records", async () => {
    const badScanId = await fetch(`${baseUrl}/api/scans/bad-id`, {
      headers: { Authorization: `Bearer ${signToken(ADMIN_ID)}` },
    });
    assert.equal(badScanId.status, 400);

    const missingScan = await fetch(`${baseUrl}/api/scans/${MISSING_OID}`, {
      headers: { Authorization: `Bearer ${signToken(ADMIN_ID)}` },
    });
    assert.equal(missingScan.status, 404);

    const missingUser = await fetch(`${baseUrl}/api/users/${MISSING_OID}`, {
      headers: { Authorization: `Bearer ${signToken(ADMIN_ID)}` },
    });
    assert.equal(missingUser.status, 404);
  });

  it("returns 400 JSON for malformed JSON bodies instead of 500", async () => {
    const res = await fetch(`${baseUrl}/api/scans/url`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${signToken(ADMIN_ID)}`,
      },
      body: "{ malformed json",
    });
    assert.equal(res.status, 400);
    const body = (await res.json()) as { success: boolean; message: string };
    assert.equal(body.success, false);
    assert.match(body.message, /Malformed JSON/i);
  });

  it("neutralizes CSV formula injection in /api/scans/export?format=csv", async () => {
    const res = await fetch(`${baseUrl}/api/scans/export?format=csv`, {
      headers: { Authorization: `Bearer ${signToken(ADMIN_ID)}` },
    });
    assert.equal(res.status, 200);
    const csv = await res.text();
    assert.ok(csv.includes("\"'=cmd|'/C calc'!A0\""));
  });

  it("detects URL edge cases (@ masking, punycode, deep subdomains) and Email auth pass/fail", () => {
    const masked = analyzeUrl("https://trusted.com@evil.xyz/login");
    assert.ok(masked.indicators.some((i) => i.code === "AT_SYMBOL_IN_URL"));
    assert.equal(masked.classification, "Malicious");

    const puny = analyzeUrl("https://xn--pypal-4ve.com/signin");
    assert.ok(puny.indicators.some((i) => i.code === "PUNYCODE_IDN_HOST"));

    const deepSub = analyzeUrl("https://a.b.c.d.example.com/path");
    assert.ok(
      deepSub.indicators.some((i) => i.code === "DEEP_SUBDOMAIN_STRUCTURE")
    );

    const emailPass = analyzeEmail({
      sender: "updates@example.com",
      subject: "Quarterly report",
      body: "Please review the attached summary.",
      headers: "Authentication-Results: spf=pass dkim=pass dmarc=pass",
    });
    assert.equal(emailPass.senderAnalysis.authentication.spf, "pass");
    assert.equal(emailPass.senderAnalysis.authentication.dkim, "pass");
    assert.equal(emailPass.senderAnalysis.authentication.dmarc, "pass");
    assert.equal(emailPass.classification, "Safe");
  });
});
