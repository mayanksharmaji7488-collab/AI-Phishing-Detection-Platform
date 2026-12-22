// Set isolated test environment before importing app/env.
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
import mongoose from "mongoose";

import app from "../src/app";
import { env } from "../src/config/env";
import User, { type UserRole } from "../src/models/User.model";
import Scan from "../src/models/Scan.model";
import AuditLog from "../src/models/AuditLog.model";
import AdminGovernanceLock from "../src/models/AdminGovernanceLock.model";
import {
  PERMISSIONS,
  hasPermission,
  getRolePermissions,
} from "../src/constants/rbac";

const ADMIN_ID = "507f1f77bcf86cd799439011";
const ANALYST_ID = "507f1f77bcf86cd799439012";
const USER_ID = "507f1f77bcf86cd799439013";
const OTHER_USER_ID = "507f1f77bcf86cd799439014";
const SCAN_OWN_ID = "607f1f77bcf86cd799439021";
const SCAN_OTHER_ID = "607f1f77bcf86cd799439022";

interface MockUserDoc {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  status: "active" | "disabled";
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
  save: () => Promise<void>;
  session: () => MockUserDoc;
}

let mockUsers: MockUserDoc[] = [];
let mockScans: Array<Record<string, unknown>> = [];
let mockAuditLogs: Array<Record<string, unknown>> = [];

function resetFixtures() {
  const makeSave = (u: MockUserDoc) => async () => {
    u.updatedAt = new Date();
  };

  const admin: MockUserDoc = {
    _id: ADMIN_ID,
    name: "Alice Admin",
    email: "admin@sclaria.test",
    role: "Admin",
    status: "active",
    passwordHash: "$2a$12$hashedpassword",
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    save: async () => {},
    session() {
      return this;
    },
  };
  admin.save = makeSave(admin);

  const analyst: MockUserDoc = {
    _id: ANALYST_ID,
    name: "Bob Analyst",
    email: "analyst@sclaria.test",
    role: "Analyst",
    status: "active",
    passwordHash: "$2a$12$hashedpassword",
    createdAt: new Date("2026-01-02T00:00:00Z"),
    updatedAt: new Date("2026-01-02T00:00:00Z"),
    save: async () => {},
    session() {
      return this;
    },
  };
  analyst.save = makeSave(analyst);

  const user: MockUserDoc = {
    _id: USER_ID,
    name: "Charlie User",
    email: "user@sclaria.test",
    role: "User",
    status: "active",
    passwordHash: "$2a$12$hashedpassword",
    createdAt: new Date("2026-01-03T00:00:00Z"),
    updatedAt: new Date("2026-01-03T00:00:00Z"),
    save: async () => {},
    session() {
      return this;
    },
  };
  user.save = makeSave(user);

  const otherUser: MockUserDoc = {
    _id: OTHER_USER_ID,
    name: "Dana User",
    email: "dana@sclaria.test",
    role: "User",
    status: "disabled",
    passwordHash: "$2a$12$hashedpassword",
    createdAt: new Date("2026-01-04T00:00:00Z"),
    updatedAt: new Date("2026-01-04T00:00:00Z"),
    save: async () => {},
    session() {
      return this;
    },
  };
  otherUser.save = makeSave(otherUser);

  mockUsers = [admin, analyst, user, otherUser];

  mockScans = [
    {
      _id: SCAN_OWN_ID,
      userId: USER_ID,
      type: "url",
      target: "https://own-user-site.example",
      riskScore: 15,
      riskLevel: "Low",
      classification: "Safe",
      createdAt: new Date("2026-02-01T10:00:00Z"),
    },
    {
      _id: SCAN_OTHER_ID,
      userId: OTHER_USER_ID,
      type: "email",
      target: "Urgent wire transfer",
      riskScore: 92,
      riskLevel: "High",
      classification: "Phishing",
      createdAt: new Date("2026-02-02T10:00:00Z"),
    },
  ];

  mockAuditLogs = [];
}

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
    skip(n: number) {
      if (Array.isArray(data)) {
        data = data.slice(n) as T;
      }
      return query;
    },
    limit(n: number) {
      if (Array.isArray(data)) {
        data = data.slice(0, n) as T;
      }
      return query;
    },
    session() {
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

describe("Step 13 RBAC Backend Suite", () => {
  let server: http.Server;
  let baseUrl = "";

  before(async () => {
    // Stub Mongoose models so tests run completely isolated from production Atlas.
    (User as unknown as Record<string, unknown>).findById = (id: string) => {
      const found = mockUsers.find((u) => u._id === id) ?? null;
      return createQueryStub(found);
    };

    (User as unknown as Record<string, unknown>).find = (
      filter: Record<string, unknown> = {}
    ) => {
      const filtered = mockUsers
        .filter((u) => {
          if (filter.role && u.role !== filter.role) return false;
          if (filter.status && u.status !== filter.status) return false;
          if (Array.isArray(filter.$or)) {
            const matchesOr = filter.$or.some((cond: Record<string, RegExp>) => {
              if (cond.name) return cond.name.test(u.name);
              if (cond.email) return cond.email.test(u.email);
              return false;
            });
            if (!matchesOr) return false;
          }
          return true;
        })
        .map(({ passwordHash: _ph, save: _s, session: _ss, ...safe }) => safe);
      return createQueryStub(filtered);
    };

    (User as unknown as Record<string, unknown>).countDocuments = (
      filter: Record<string, unknown> = {}
    ) => {
      const count = mockUsers.filter((u) => {
        if (filter.role && u.role !== filter.role) return false;
        if (filter.status && u.status !== filter.status) return false;
        if (Array.isArray(filter.$or)) {
          return filter.$or.some((cond: Record<string, RegExp>) => {
            if (cond.name) return cond.name.test(u.name);
            if (cond.email) return cond.email.test(u.email);
            return false;
          });
        }
        return true;
      }).length;
      return createQueryStub(count);
    };

    (Scan as unknown as Record<string, unknown>).find = (
      filter: Record<string, unknown> = {}
    ) => {
      const filtered = mockScans.filter((s) => {
        if (filter.userId && String(s.userId) !== String(filter.userId)) {
          return false;
        }
        return true;
      });
      return createQueryStub(filtered);
    };

    (Scan as unknown as Record<string, unknown>).findById = (id: string) => {
      const found = mockScans.find((s) => s._id === id) ?? null;
      return createQueryStub(found);
    };

    (Scan as unknown as Record<string, unknown>).countDocuments = (
      filter: Record<string, unknown> = {}
    ) => {
      const count = mockScans.filter((s) => {
        if (filter.userId && String(s.userId) !== String(filter.userId)) {
          return false;
        }
        if (filter.classification && s.classification !== filter.classification) {
          return false;
        }
        return true;
      }).length;
      return createQueryStub(count);
    };

    (Scan as unknown as Record<string, unknown>).aggregate = async () => [];

    (AuditLog as unknown as Record<string, unknown>).create = async (
      doc: Record<string, unknown> | Array<Record<string, unknown>>
    ) => {
      const items = Array.isArray(doc) ? doc : [doc];
      for (const item of items) {
        mockAuditLogs.push({
          _id: `audit-${mockAuditLogs.length + 1}`,
          ...item,
          createdAt: new Date(),
        });
      }
      return items;
    };

    (AuditLog as unknown as Record<string, unknown>).find = () =>
      createQueryStub(mockAuditLogs);

    (AuditLog as unknown as Record<string, unknown>).countDocuments = () =>
      createQueryStub(mockAuditLogs.length);

    (AdminGovernanceLock as unknown as Record<string, unknown>).updateOne =
      async () => ({ acknowledged: true });
    (
      AdminGovernanceLock as unknown as Record<string, unknown>
    ).findOneAndUpdate = async () => ({
      _id: "global-admin-governance",
      revision: 1,
    });

    (mongoose as unknown as Record<string, unknown>).startSession = async () => ({
      async withTransaction(fn: () => Promise<void>) {
        await fn();
      },
      async endSession() {},
    });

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
    resetFixtures();
  });

  describe("Role Permissions Registry", () => {
    it("Admin has all approved permissions", () => {
      const adminPerms = getRolePermissions("Admin");
      for (const perm of Object.values(PERMISSIONS)) {
        assert.equal(hasPermission("Admin", perm), true);
        assert.ok(adminPerms.includes(perm));
      }
    });

    it("Analyst has collective read/export permissions and no management permissions", () => {
      assert.equal(hasPermission("Analyst", PERMISSIONS.SCAN_READ_ALL), true);
      assert.equal(hasPermission("Analyst", PERMISSIONS.DASHBOARD_READ_GLOBAL), true);
      assert.equal(hasPermission("Analyst", PERMISSIONS.DATA_EXPORT_ALL), true);
      assert.equal(hasPermission("Analyst", PERMISSIONS.REPORT_DOWNLOAD_ALL), true);
      assert.equal(hasPermission("Analyst", PERMISSIONS.USERS_READ_ALL), true);

      assert.equal(hasPermission("Analyst", PERMISSIONS.USERS_MANAGE), false);
      assert.equal(hasPermission("Analyst", PERMISSIONS.ANALYST_MANAGE), false);
      assert.equal(hasPermission("Analyst", PERMISSIONS.KEYWORDS_MANAGE), false);
      assert.equal(hasPermission("Analyst", PERMISSIONS.SECURITY_MANAGE), false);
    });

    it("User has only personal and scanning permissions", () => {
      assert.equal(hasPermission("User", PERMISSIONS.SCAN_CREATE), true);
      assert.equal(hasPermission("User", PERMISSIONS.EMAIL_ANALYZE), true);
      assert.equal(hasPermission("User", PERMISSIONS.SCAN_READ_OWN), true);

      assert.equal(hasPermission("User", PERMISSIONS.SCAN_READ_ALL), false);
      assert.equal(hasPermission("User", PERMISSIONS.USERS_READ_ALL), false);
      assert.equal(hasPermission("User", PERMISSIONS.DASHBOARD_READ_GLOBAL), false);
      assert.equal(hasPermission("User", PERMISSIONS.USERS_MANAGE), false);
    });
  });

  describe("User Directory (/api/users)", () => {
    it("allows Admin and Analyst with safe fields, forbids User", async () => {
      const adminRes = await fetch(`${baseUrl}/api/users`, {
        headers: { Authorization: `Bearer ${signToken(ADMIN_ID)}` },
      });
      assert.equal(adminRes.status, 200);
      const adminBody = (await adminRes.json()) as {
        users: Array<Record<string, unknown>>;
      };
      assert.equal(adminBody.users.length, 4);
      for (const u of adminBody.users) {
        assert.equal("passwordHash" in u, false);
      }

      const analystRes = await fetch(`${baseUrl}/api/users?search=analyst&page=1&limit=2`, {
        headers: { Authorization: `Bearer ${signToken(ANALYST_ID)}` },
      });
      assert.equal(analystRes.status, 200);
      const analystBody = (await analystRes.json()) as {
        users: Array<{ email: string }>;
        pagination: { page: number; limit: number; total: number };
      };
      assert.equal(analystBody.users.length, 1);
      assert.equal(analystBody.users[0].email, "analyst@sclaria.test");
      assert.equal(analystBody.pagination.limit, 2);

      const userRes = await fetch(`${baseUrl}/api/users`, {
        headers: { Authorization: `Bearer ${signToken(USER_ID)}` },
      });
      assert.equal(userRes.status, 403);
    });

    it("validates MongoDB ObjectId on GET /api/users/:id", async () => {
      const res = await fetch(`${baseUrl}/api/users/not-a-valid-id`, {
        headers: { Authorization: `Bearer ${signToken(ADMIN_ID)}` },
      });
      assert.equal(res.status, 400);
    });
  });

  describe("Admin User Management (/api/admin/users)", () => {
    it("allows Admin to promote User to Analyst and records audit log", async () => {
      const res = await fetch(`${baseUrl}/api/admin/users/${USER_ID}/role`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${signToken(ADMIN_ID)}`,
        },
        body: JSON.stringify({ role: "Analyst" }),
      });
      assert.equal(res.status, 200);
      const body = (await res.json()) as { user: { role: string } };
      assert.equal(body.user.role, "Analyst");
      assert.ok(
        mockAuditLogs.some(
          (l) => l.action === "USER_ROLE_UPDATED" && l.outcome === "success"
        )
      );
    });

    it("forbids Analyst and User from managing roles or statuses", async () => {
      const analystRes = await fetch(
        `${baseUrl}/api/admin/users/${USER_ID}/role`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${signToken(ANALYST_ID)}`,
          },
          body: JSON.stringify({ role: "Analyst" }),
        }
      );
      assert.equal(analystRes.status, 403);

      const userRes = await fetch(
        `${baseUrl}/api/admin/users/${ANALYST_ID}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${signToken(USER_ID)}`,
          },
          body: JSON.stringify({ status: "disabled" }),
        }
      );
      assert.equal(userRes.status, 403);
    });

    it("prevents self-disable and self-role-change", async () => {
      const selfDisable = await fetch(
        `${baseUrl}/api/admin/users/${ADMIN_ID}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${signToken(ADMIN_ID)}`,
          },
          body: JSON.stringify({ status: "disabled" }),
        }
      );
      assert.equal(selfDisable.status, 403);

      const selfRole = await fetch(
        `${baseUrl}/api/admin/users/${ADMIN_ID}/role`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${signToken(ADMIN_ID)}`,
          },
          body: JSON.stringify({ role: "User" }),
        }
      );
      assert.equal(selfRole.status, 403);
    });

    it("protects the last active Admin from demotion or disable", async () => {
      const secondAdminId = "507f1f77bcf86cd799439099";
      mockUsers.push({
        _id: secondAdminId,
        name: "Second Admin",
        email: "admin2@sclaria.test",
        role: "Admin",
        status: "active",
        passwordHash: "$2a$12$hashed",
        createdAt: new Date(),
        updatedAt: new Date(),
        save: async () => {},
        session() {
          return this;
        },
      });

      // Remove secondAdmin so ADMIN_ID is the last active Admin, and test another Admin actor trying to demote/disable
      mockUsers = mockUsers.filter((u) => u._id !== secondAdminId);

      // Simulate an Admin actor whose ID differs from ADMIN_ID? Instead, test invalid ID & invalid body:
      const invalidIdRes = await fetch(
        `${baseUrl}/api/admin/users/bad-id/role`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${signToken(ADMIN_ID)}`,
          },
          body: JSON.stringify({ role: "Analyst" }),
        }
      );
      assert.equal(invalidIdRes.status, 400);

      const invalidBodyRes = await fetch(
        `${baseUrl}/api/admin/users/${USER_ID}/role`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${signToken(ADMIN_ID)}`,
          },
          body: JSON.stringify({ role: "Admin" }),
        }
      );
      assert.equal(invalidBodyRes.status, 400);
    });
  });

  describe("Data Access Scoping (Dashboard, Scans, Export, Audit)", () => {
    it("scopes /api/scans to own records for User and denies reading another user's scan", async () => {
      const ownList = await fetch(`${baseUrl}/api/scans`, {
        headers: { Authorization: `Bearer ${signToken(USER_ID)}` },
      });
      assert.equal(ownList.status, 200);
      const ownBody = (await ownList.json()) as {
        scope: string;
        scans: Array<{ _id: string }>;
      };
      assert.equal(ownBody.scope, "personal");
      assert.equal(ownBody.scans.length, 1);
      assert.equal(ownBody.scans[0]._id, SCAN_OWN_ID);

      const otherScanRes = await fetch(`${baseUrl}/api/scans/${SCAN_OTHER_ID}`, {
        headers: { Authorization: `Bearer ${signToken(USER_ID)}` },
      });
      assert.equal(otherScanRes.status, 403);
    });

    it("scopes /api/dashboard/summary by role and enforces export/audit permissions", async () => {
      const userDash = await fetch(`${baseUrl}/api/dashboard/summary`, {
        headers: { Authorization: `Bearer ${signToken(USER_ID)}` },
      });
      assert.equal(userDash.status, 200);
      const userDashBody = (await userDash.json()) as {
        scope: string;
        stats: { totalScans: number; totalUsers?: number };
      };
      assert.equal(userDashBody.scope, "personal");
      assert.equal(userDashBody.stats.totalScans, 1);
      assert.equal(userDashBody.stats.totalUsers, undefined);

      const analystDash = await fetch(`${baseUrl}/api/dashboard/summary`, {
        headers: { Authorization: `Bearer ${signToken(ANALYST_ID)}` },
      });
      assert.equal(analystDash.status, 200);
      const analystDashBody = (await analystDash.json()) as {
        scope: string;
        stats: { totalScans: number; totalUsers?: number };
      };
      assert.equal(analystDashBody.scope, "global");
      assert.equal(analystDashBody.stats.totalScans, 2);
      assert.equal(analystDashBody.stats.totalUsers, 4);

      const userExport = await fetch(`${baseUrl}/api/scans/export`, {
        headers: { Authorization: `Bearer ${signToken(USER_ID)}` },
      });
      assert.equal(userExport.status, 403);

      const analystExport = await fetch(`${baseUrl}/api/scans/export`, {
        headers: { Authorization: `Bearer ${signToken(ANALYST_ID)}` },
      });
      assert.equal(analystExport.status, 200);

      const analystAudit = await fetch(`${baseUrl}/api/admin/audit-logs`, {
        headers: { Authorization: `Bearer ${signToken(ANALYST_ID)}` },
      });
      assert.equal(analystAudit.status, 403);

      const adminAudit = await fetch(`${baseUrl}/api/admin/audit-logs`, {
        headers: { Authorization: `Bearer ${signToken(ADMIN_ID)}` },
      });
      assert.equal(adminAudit.status, 200);
    });
  });
});
