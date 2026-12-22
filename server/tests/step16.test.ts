process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/sclaria_step16_test";
process.env.JWT_SECRET = "test-only-jwt-secret-key-at-least-32-characters-long";
process.env.JWT_EXPIRES_IN = "1h";
process.env.CLIENT_ORIGIN = "http://localhost:5173";

import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import jwt from "jsonwebtoken";

import app from "../src/app";
import { env } from "../src/config/env";
import User from "../src/models/User.model";
import Scan from "../src/models/Scan.model";
import Notification from "../src/models/Notification.model";
import { createUserNotification } from "../src/utils/notification";

const ADMIN_ID = "507f1f77bcf86cd799439011";
const USER_ID = "507f1f77bcf86cd799439013";
const OTHER_USER_ID = "507f1f77bcf86cd799439014";

function token(userId: string): string {
  return jwt.sign({ sub: userId }, env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "1h",
  });
}

function query<T>(value: T) {
  const result = {
    select() {
      return result;
    },
    sort() {
      return result;
    },
    limit() {
      return result;
    },
    populate() {
      return result;
    },
    lean() {
      return Promise.resolve(value);
    },
    then(onFulfilled?: (data: T) => unknown, onRejected?: (reason: unknown) => unknown) {
      return Promise.resolve(value).then(onFulfilled, onRejected);
    },
  };
  return result;
}

describe("Step 16 notifications, search, settings, chat, and analytics", () => {
  let server: http.Server;
  let baseUrl: string;
  const notifications = [
    {
      _id: "607f1f77bcf86cd799439001",
      userId: USER_ID,
      type: "scan_completed",
      title: "URL Scan: Safe",
      message: "Complete",
      link: "/history",
      read: false,
      createdAt: new Date("2026-12-21T10:00:00Z"),
    },
    {
      _id: "607f1f77bcf86cd799439002",
      userId: OTHER_USER_ID,
      type: "security_event",
      title: "Other account",
      message: "Private",
      read: false,
      createdAt: new Date("2026-12-21T09:00:00Z"),
    },
  ];

  before(async () => {
    const users = {
      [ADMIN_ID]: { _id: ADMIN_ID, name: "Admin", email: "admin@test.dev", role: "Admin", status: "active" },
      [USER_ID]: { _id: USER_ID, name: "User", email: "user@test.dev", role: "User", status: "active" },
    } as const;
    (User as unknown as Record<string, unknown>).findById = (id: string) => query(users[id as keyof typeof users] ?? null);
    (User as unknown as Record<string, unknown>).find = () => query(Object.values(users));
    (User as unknown as Record<string, unknown>).countDocuments = () => Promise.resolve(Object.keys(users).length);

    (Notification as unknown as Record<string, unknown>).find = (filter: { userId: string }) =>
      query(notifications.filter((item) => item.userId === String(filter.userId)));
    (Notification as unknown as Record<string, unknown>).countDocuments = (filter: { userId: string; read?: boolean }) =>
      Promise.resolve(notifications.filter((item) => item.userId === String(filter.userId) && (filter.read === undefined || item.read === filter.read)).length);
    (Notification as unknown as Record<string, unknown>).findById = (id: string) => {
      const item = notifications.find((candidate) => candidate._id === id);
      return item
        ? { ...item, userId: { toString: () => item.userId }, save: async () => { item.read = true; } }
        : null;
    };
    (Notification as unknown as Record<string, unknown>).updateMany = async (filter: { userId: string }) => {
      notifications.filter((item) => item.userId === String(filter.userId)).forEach((item) => { item.read = true; });
    };

    const scans = [
      { _id: "607f1f77bcf86cd799439101", userId: USER_ID, type: "url", target: "https://personal.example", riskLevel: "Low", riskScore: 10, classification: "Safe", createdAt: new Date() },
      { _id: "607f1f77bcf86cd799439102", userId: OTHER_USER_ID, type: "email", target: "invoice alert", riskLevel: "High", riskScore: 95, classification: "Malicious", createdAt: new Date() },
    ];
    (Scan as unknown as Record<string, unknown>).find = (filter: { userId?: string }) => query(scans.filter((item) => !filter.userId || item.userId === String(filter.userId)));
    (Scan as unknown as Record<string, unknown>).countDocuments = (filter: { userId?: string; classification?: string | { $in: string[] } } = {}) => Promise.resolve(scans.filter((item) => {
      if (filter.userId && item.userId !== String(filter.userId)) return false;
      if (typeof filter.classification === "string" && item.classification !== filter.classification) return false;
      if (typeof filter.classification === "object" && !filter.classification.$in.includes(item.classification)) return false;
      return true;
    }).length);
    (Scan as unknown as Record<string, unknown>).aggregate = async () => [{ _id: new Date().toISOString().slice(0, 10), scans: 2 }];

    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    assert.ok(address && typeof address === "object");
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  after(async () => new Promise<void>((resolve) => server.close(() => resolve())));

  it("keeps notification writes out of disconnected Mongoose buffers", async () => {
    assert.equal(await createUserNotification({ userId: USER_ID, type: "scan_completed", title: "Test", message: "Test" }), false);
  });

  it("lists only the authenticated user's notifications and supports read actions", async () => {
    const headers = { Authorization: `Bearer ${token(USER_ID)}` };
    const list = await fetch(`${baseUrl}/api/notifications`, { headers });
    assert.equal(list.status, 200);
    const body = await list.json() as { notifications: Array<{ _id: string }>; unreadCount: number };
    assert.deepEqual(body.notifications.map((item) => item._id), [notifications[0]._id]);
    assert.equal(body.unreadCount, 1);

    const forbidden = await fetch(`${baseUrl}/api/notifications/${notifications[1]._id}/read`, { method: "PATCH", headers });
    assert.equal(forbidden.status, 403);
    const one = await fetch(`${baseUrl}/api/notifications/${notifications[0]._id}/read`, { method: "PATCH", headers });
    assert.equal(one.status, 200);
    assert.equal(notifications[0].read, true);
    const all = await fetch(`${baseUrl}/api/notifications/read-all`, { method: "PATCH", headers });
    assert.equal(all.status, 200);
  });

  it("enforces search scope, rejects short queries, and returns only safe fields", async () => {
    const userHeaders = { Authorization: `Bearer ${token(USER_ID)}` };
    assert.equal((await fetch(`${baseUrl}/api/search?q=x`, { headers: userHeaders })).status, 400);
    const personal = await fetch(`${baseUrl}/api/search?q=example`, { headers: userHeaders });
    const personalBody = await personal.json() as { results: { scans: Array<{ userId?: string }>; users: unknown[] } };
    assert.equal(personal.status, 200);
    assert.equal(personalBody.results.scans.length, 1);
    assert.equal(personalBody.results.users.length, 0);

    const admin = await fetch(`${baseUrl}/api/search?q=example`, { headers: { Authorization: `Bearer ${token(ADMIN_ID)}` } });
    const adminBody = await admin.json() as { results: { scans: Array<{ target: string }>; users: Array<Record<string, unknown>> } };
    assert.equal(admin.status, 200);
    assert.equal(adminBody.results.scans[0].target, "https://personal.example");
    assert.equal("passwordHash" in adminBody.results.users[0], false);
  });

  it("returns scoped dashboard activity and handles unavailable AI chat explicitly", async () => {
    const dash = await fetch(`${baseUrl}/api/dashboard/summary?range=7d`, { headers: { Authorization: `Bearer ${token(USER_ID)}` } });
    const dashboard = await dash.json() as { scope: string; weeklyActivity: Array<{ date: string; scans: number }> };
    assert.equal(dash.status, 200);
    assert.equal(dashboard.scope, "personal");
    assert.equal(dashboard.weeklyActivity.length, 7);
    assert.ok(dashboard.weeklyActivity.some((day) => day.scans === 2));

    const chat = await fetch(`${baseUrl}/api/chat`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token(USER_ID)}` }, body: JSON.stringify({ message: "How do I spot phishing?" }) });
    assert.equal(chat.status, 503);
  });

  it("validates password changes before accessing credentials", async () => {
    const response = await fetch(`${baseUrl}/api/auth/password`, { method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token(USER_ID)}` }, body: JSON.stringify({ currentPassword: "old", newPassword: "short", confirmPassword: "short" }) });
    assert.equal(response.status, 400);
  });
});
