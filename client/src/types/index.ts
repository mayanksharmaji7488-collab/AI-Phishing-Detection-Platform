export type UserRole = "Admin" | "Analyst" | "User";

export type UserStatus = "active" | "disabled";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface DirectoryUser {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type ScanClassification =
  | "Safe"
  | "Suspicious"
  | "Malicious"
  | "Phishing"
  | "Unknown";

export interface DetectionIndicator {
  code: string;
  label: string;
  severity: "low" | "medium" | "high";
  weight: number;
  detail: string;
}

export interface UrlAnalysisResult {
  originalUrl: string;
  normalizedUrl: string;
  protocol: string;
  hostname: string;
  domain: string;
  isHttps: boolean;
  riskScore: number;
  riskLevel: "Low" | "Medium" | "High";
  classification: ScanClassification;
  reasons: string[];
  indicators: DetectionIndicator[];
  analyzedAt: string;
}

export interface EmailAuthenticationResult {
  spf: "pass" | "fail" | "softfail" | "neutral" | "unavailable";
  dkim: "pass" | "fail" | "unavailable";
  dmarc: "pass" | "fail" | "unavailable";
}

export interface EmailAnalysisResult {
  riskScore: number;
  riskLevel: "Low" | "Medium" | "High";
  classification: ScanClassification;
  reasons: string[];
  indicators: DetectionIndicator[];
  extractedUrls: Array<{
    url: string;
    normalizedUrl: string;
    riskScore: number;
    classification: ScanClassification;
  }>;
  senderAnalysis: {
    senderAddress: string;
    senderDomain: string;
    replyToAddress?: string;
    replyToDomain?: string;
    replyToMismatch: boolean;
    authentication: EmailAuthenticationResult;
  };
  analyzedAt: string;
}

export type DashboardRange = "7d" | "30d" | "90d";

export interface DashboardSummary {
  success: boolean;
  scope: "global" | "personal";
  range?: DashboardRange;
  stats: {
    totalScans: number;
    safeScans: number;
    suspiciousScans?: number;
    maliciousScans?: number;
    threatsDetected: number;
    detectionRate: number;
    totalUsers?: number;
    activeUsers?: number;
  };
  weeklyActivity: Array<{
    day: string;
    label?: string;
    date: string;
    scans: number;
  }>;
  threatDistribution: Array<{
    name: string;
    count: number;
    value: number;
  }>;
  recentScans: Array<{
    _id: string;
    type: "url" | "email";
    target: string;
    riskScore: number;
    riskLevel: "Low" | "Medium" | "High";
    classification: ScanClassification;
    createdAt: string;
    userId?:
      | string
      | {
          _id?: string;
          name?: string;
          email?: string;
        };
  }>;
}

export interface ScanRecord {
  _id: string;
  type: "url" | "email";
  target: string;
  riskScore: number;
  riskLevel: "Low" | "Medium" | "High";
  classification: ScanClassification;
  summary?: string;
  reasons?: string[];
  indicators?: DetectionIndicator[];
  createdAt: string;
  userId?:
    | string
    | {
        _id?: string;
        name?: string;
        email?: string;
        role?: UserRole;
      };
}

export interface AuditLogRecord {
  _id: string;
  actorId?: string;
  actorEmail?: string;
  actorRole?: string;
  action: string;
  targetType: string;
  targetId?: string;
  outcome: "success" | "denied";
  details?: Record<string, unknown>;
  ipAddress?: string;
  createdAt: string;
}

export interface NotificationItem {
  _id: string;
  type:
    | "scan_completed"
    | "suspicious_url"
    | "malicious_url"
    | "suspicious_email"
    | "malicious_email"
    | "security_event"
    | "admin_event";
  title: string;
  message: string;
  link?: string;
  read: boolean;
  createdAt: string;
}

export interface GlobalSearchResponse {
  success: boolean;
  query: string;
  results: {
    scans: Array<{
      _id: string;
      type: "url" | "email";
      target: string;
      riskLevel: "Low" | "Medium" | "High";
      classification: ScanClassification;
      createdAt: string;
    }>;
    users: Array<{
      _id: string;
      name: string;
      email: string;
      role: UserRole;
      status: UserStatus;
    }>;
  };
}
