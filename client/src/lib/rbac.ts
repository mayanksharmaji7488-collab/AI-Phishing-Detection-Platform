import type { UserRole } from "../types";

export const PERMISSIONS = {
  SCAN_CREATE: "scan:create",
  EMAIL_ANALYZE: "email:analyze",

  SCAN_READ_OWN: "scan:read:own",
  SCAN_READ_ALL: "scan:read:all",

  DETECTION_READ_ALL: "detection:read:all",
  DASHBOARD_READ_GLOBAL: "dashboard:read:global",

  DATA_EXPORT_ALL: "data:export:all",
  REPORT_DOWNLOAD_ALL: "report:download:all",

  USERS_READ_ALL: "users:read:all",
  USERS_MANAGE: "users:manage",
  ANALYST_MANAGE: "analyst:manage",

  KEYWORDS_MANAGE: "keywords:manage",
  SECURITY_MANAGE: "security:manage",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  Admin: [
    PERMISSIONS.SCAN_CREATE,
    PERMISSIONS.EMAIL_ANALYZE,
    PERMISSIONS.SCAN_READ_OWN,
    PERMISSIONS.SCAN_READ_ALL,
    PERMISSIONS.DETECTION_READ_ALL,
    PERMISSIONS.DASHBOARD_READ_GLOBAL,
    PERMISSIONS.DATA_EXPORT_ALL,
    PERMISSIONS.REPORT_DOWNLOAD_ALL,
    PERMISSIONS.USERS_READ_ALL,
    PERMISSIONS.USERS_MANAGE,
    PERMISSIONS.ANALYST_MANAGE,
    PERMISSIONS.KEYWORDS_MANAGE,
    PERMISSIONS.SECURITY_MANAGE,
  ],
  Analyst: [
    PERMISSIONS.SCAN_CREATE,
    PERMISSIONS.EMAIL_ANALYZE,
    PERMISSIONS.SCAN_READ_OWN,
    PERMISSIONS.SCAN_READ_ALL,
    PERMISSIONS.DETECTION_READ_ALL,
    PERMISSIONS.DASHBOARD_READ_GLOBAL,
    PERMISSIONS.DATA_EXPORT_ALL,
    PERMISSIONS.REPORT_DOWNLOAD_ALL,
    PERMISSIONS.USERS_READ_ALL,
  ],
  User: [
    PERMISSIONS.SCAN_CREATE,
    PERMISSIONS.EMAIL_ANALYZE,
    PERMISSIONS.SCAN_READ_OWN,
  ],
};

export function getRolePermissions(role: UserRole): readonly Permission[] {
  return ROLE_PERMISSIONS[role] ?? [];
}

export function hasRole(
  role: UserRole | undefined | null,
  allowedRoles: readonly UserRole[]
): boolean {
  if (!role) return false;
  return allowedRoles.includes(role);
}

export function hasPermission(
  role: UserRole | undefined | null,
  permission: Permission,
  serverPermissions?: readonly string[]
): boolean {
  if (!role) return false;
  if (serverPermissions && serverPermissions.length > 0) {
    return serverPermissions.includes(permission);
  }
  return getRolePermissions(role).includes(permission);
}
