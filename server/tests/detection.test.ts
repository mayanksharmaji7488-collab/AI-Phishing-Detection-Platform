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
import { analyzeUrl, UrlValidationError } from "../src/detection/urlAnalyzer";
import { analyzeEmail } from "../src/detection/emailAnalyzer";
import { classifyScore } from "../src/detection/scoring";

const ADMIN_ID = "507f1f77bcf86cd799439011";
const ANALYST_ID = "507f1f77bcf86cd799439012";
const USER_ID = "507f1f77bcf86cd799439013";

function signToken(userId: string): string {
  return jwt.sign({ sub: userId }, env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "1h",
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

describe("Step 14 Phishing Detection Engine & API Suite", () => {
  let server: http.Server;
  let baseUrl = "";
  let persistedScans: Array<Record<string, unknown>> = [];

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
    [ANALYST_ID]: {
      _id: ANALYST_ID,
      name: "Analyst",
      email: "analyst@sclaria.test",
      role: "Analyst",
      status: "active",
    },
    [USER_ID]: {
      _id: USER_ID,
      name: "User",
      email: "user@sclaria.test",
      role: "User",
      status: "active",
    },
  };

  before(async () => {
    (User as unknown as Record<string, unknown>).findById = (id: string) =>
      createQueryStub(usersById[id] ?? null);

    (Scan as unknown as Record<string, unknown>).create = async (
      doc: Record<string, unknown>
    ) => {
      const record = {
        _id: `607f1f77bcf86cd79943910${persistedScans.length + 1}`,
        ...doc,
        createdAt: new Date(),
      };
      persistedScans.push(record);
      return record;
    };

    (Scan as unknown as Record<string, unknown>).find = (
      filter: Record<string, unknown> = {}
    ) => {
      const filtered = persistedScans.filter((s) => {
        if (filter.userId && String(s.userId) !== String(filter.userId)) {
          return false;
        }
        return true;
      });
      return createQueryStub(filtered);
    };

    (Scan as unknown as Record<string, unknown>).countDocuments = (
      filter: Record<string, unknown> = {}
    ) => {
      const count = persistedScans.filter((s) => {
        if (filter.userId && String(s.userId) !== String(filter.userId)) {
          return false;
        }
        return true;
      }).length;
      return createQueryStub(count);
    };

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
    persistedScans = [];
  });

  describe("URL Detection Engine", () => {
    it("validates and normalizes URLs and rejects unsafe protocols", () => {
      assert.throws(() => analyzeUrl(""), UrlValidationError);
      assert.throws(() => analyzeUrl("not-a-url"), UrlValidationError);
      assert.throws(() => analyzeUrl("javascript:alert(1)"), UrlValidationError);
      assert.throws(
        () => analyzeUrl(`https://example.com/${"a".repeat(2050)}`),
        UrlValidationError
      );

      const res = analyzeUrl("HTTPS://Example.COM:443/docs#section");
      assert.equal(res.normalizedUrl, "https://example.com/docs");
      assert.equal(res.hostname, "example.com");
      assert.equal(res.isHttps, true);
    });

    it("classifies Safe, Suspicious, and Malicious URLs consistently with thresholds", () => {
      const safe = analyzeUrl("https://example.com/about");
      assert.equal(safe.classification, "Safe");
      assert.equal(safe.riskLevel, "Low");
      assert.ok(safe.riskScore < 25);

      // Single weak HTTP indicator must not mark as Suspicious or Malicious
      const httpOnly = analyzeUrl("http://example.com");
      assert.equal(httpOnly.classification, "Safe");

      // URL shortener -> Suspicious (weight 25)
      const suspicious = analyzeUrl("https://bit.ly/3xYzAbC");
      assert.equal(suspicious.classification, "Suspicious");
      assert.equal(suspicious.riskLevel, "Medium");
      assert.ok(suspicious.riskScore >= 25 && suspicious.riskScore < 60);

      // HTTPS + lookalike + suspicious TLD + keyword -> Malicious (HTTPS is not proof of safety)
      const malicious = analyzeUrl("https://paypa1-verify.xyz/login");
      assert.equal(malicious.classification, "Malicious");
      assert.equal(malicious.riskLevel, "High");
      assert.ok(malicious.riskScore >= 60);
    });

    it("detects IP-based URLs and SSRF/private/localhost targets", () => {
      const loopback = analyzeUrl("http://127.0.0.1:8080/admin");
      assert.ok(
        loopback.indicators.some((i) => i.code === "PRIVATE_OR_INTERNAL_HOST")
      );
      assert.ok(loopback.indicators.some((i) => i.code === "IP_BASED_HOST"));
      assert.equal(loopback.classification, "Malicious");

      const privateIp = analyzeUrl("https://192.168.1.10/login");
      assert.ok(
        privateIp.indicators.some((i) => i.code === "PRIVATE_OR_INTERNAL_HOST")
      );

      const localhost = analyzeUrl("http://localhost/internal");
      assert.ok(
        localhost.indicators.some((i) => i.code === "PRIVATE_OR_INTERNAL_HOST")
      );
    });

    it("applies documented scoring thresholds deterministically", () => {
      assert.equal(classifyScore(0).classification, "Safe");
      assert.equal(classifyScore(24).classification, "Safe");
      assert.equal(classifyScore(25).classification, "Suspicious");
      assert.equal(classifyScore(59).classification, "Suspicious");
      assert.equal(classifyScore(60).classification, "Malicious");
      assert.equal(classifyScore(100).classification, "Malicious");
    });
  });

  describe("Email Detection Engine", () => {
    it("analyzes safe emails and marks missing auth headers as unavailable", () => {
      const result = analyzeEmail({
        sender: "newsletter@example.com",
        subject: "Monthly engineering digest",
        body: "Here is our monthly summary of open-source releases.",
      });
      assert.equal(result.classification, "Safe");
      assert.equal(result.senderAnalysis.replyToMismatch, false);
      assert.equal(result.senderAnalysis.authentication.spf, "unavailable");
      assert.equal(result.senderAnalysis.authentication.dkim, "unavailable");
      assert.equal(result.senderAnalysis.authentication.dmarc, "unavailable");
    });

    it("detects sender/reply-to mismatch, phishing language, failed auth headers, and embedded URLs", () => {
      const result = analyzeEmail({
        sender: "security@paypal-alerts.xyz",
        replyTo: "attacker@gmail.com",
        subject: "URGENT: Your PayPal account will be suspended within 24 hours",
        body: "Verify your password immediately via https://paypa1-secure.xyz/login or send a wire transfer.",
        headers: "Authentication-Results: spf=fail dkim=fail dmarc=fail",
      });

      assert.equal(result.classification, "Malicious");
      assert.equal(result.riskLevel, "High");
      assert.equal(result.senderAnalysis.replyToMismatch, true);
      assert.equal(result.senderAnalysis.authentication.spf, "fail");
      assert.equal(result.senderAnalysis.authentication.dkim, "fail");
      assert.equal(result.senderAnalysis.authentication.dmarc, "fail");
      assert.equal(result.extractedUrls.length, 1);
      assert.equal(result.extractedUrls[0].classification, "Malicious");
    });
  });

  describe("Scan API Endpoints & RBAC Integration", () => {
    it("requires authentication on POST /api/scans/url and POST /api/scans/email", async () => {
      const urlRes = await fetch(`${baseUrl}/api/scans/url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: "https://example.com" }),
      });
      assert.equal(urlRes.status, 401);

      const emailRes = await fetch(`${baseUrl}/api/scans/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sender: "a@example.com",
          subject: "Hello",
          body: "Test",
        }),
      });
      assert.equal(emailRes.status, 401);
    });

    it("persists URL and Email scans and rejects invalid/oversized payloads", async () => {
      const invalidUrl = await fetch(`${baseUrl}/api/scans/url`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${signToken(USER_ID)}`,
        },
        body: JSON.stringify({ url: "javascript:alert(1)" }),
      });
      assert.equal(invalidUrl.status, 400);

      const oversizedUrl = await fetch(`${baseUrl}/api/scans/url`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${signToken(USER_ID)}`,
        },
        body: JSON.stringify({ url: `https://example.com/${"a".repeat(2050)}` }),
      });
      assert.equal(oversizedUrl.status, 400);

      const validUrl = await fetch(`${baseUrl}/api/scans/url`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${signToken(USER_ID)}`,
        },
        body: JSON.stringify({ url: "https://paypa1-verify.xyz/login" }),
      });
      assert.equal(validUrl.status, 201);
      const urlBody = (await validUrl.json()) as {
        scanId: string;
        result: { classification: string };
      };
      assert.ok(urlBody.scanId);
      assert.equal(urlBody.result.classification, "Malicious");
      assert.equal(persistedScans.length, 1);

      const validEmail = await fetch(`${baseUrl}/api/scans/email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${signToken(ANALYST_ID)}`,
        },
        body: JSON.stringify({
          sender: "alert@example.com",
          replyTo: "other@evil.xyz",
          subject: "Urgent: Verify your account",
          body: "Please verify your password now.",
        }),
      });
      assert.equal(validEmail.status, 201);
      assert.equal(persistedScans.length, 2);
      // Raw email body must not be persisted directly on the Scan document
      assert.equal("body" in persistedScans[1], false);
    });

    it("enforces ownership on GET /api/scans and export authorization", async () => {
      await fetch(`${baseUrl}/api/scans/url`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${signToken(USER_ID)}`,
        },
        body: JSON.stringify({ url: "https://example.com" }),
      });
      await fetch(`${baseUrl}/api/scans/url`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${signToken(ADMIN_ID)}`,
        },
        body: JSON.stringify({ url: "https://bit.ly/test123" }),
      });

      const userHistory = await fetch(`${baseUrl}/api/scans`, {
        headers: { Authorization: `Bearer ${signToken(USER_ID)}` },
      });
      assert.equal(userHistory.status, 200);
      const userBody = (await userHistory.json()) as {
        scope: string;
        scans: unknown[];
      };
      assert.equal(userBody.scope, "personal");
      assert.equal(userBody.scans.length, 1);

      const analystHistory = await fetch(`${baseUrl}/api/scans`, {
        headers: { Authorization: `Bearer ${signToken(ANALYST_ID)}` },
      });
      assert.equal(analystHistory.status, 200);
      const analystBody = (await analystHistory.json()) as {
        scope: string;
        scans: unknown[];
      };
      assert.equal(analystBody.scope, "global");
      assert.equal(analystBody.scans.length, 2);

      const userExport = await fetch(`${baseUrl}/api/scans/export`, {
        headers: { Authorization: `Bearer ${signToken(USER_ID)}` },
      });
      assert.equal(userExport.status, 403);

      const adminExport = await fetch(`${baseUrl}/api/scans/export`, {
        headers: { Authorization: `Bearer ${signToken(ADMIN_ID)}` },
      });
      assert.equal(adminExport.status, 200);
    });
  });
});
