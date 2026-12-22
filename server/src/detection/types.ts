export type DetectionClassification =
  | "Safe"
  | "Suspicious"
  | "Malicious"
  | "Unknown";

export type RiskLevel = "Low" | "Medium" | "High";

export type IndicatorSeverity = "low" | "medium" | "high";

export interface DetectionIndicator {
  code: string;
  label: string;
  severity: IndicatorSeverity;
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
  riskLevel: RiskLevel;
  classification: DetectionClassification;
  reasons: string[];
  indicators: DetectionIndicator[];
  analyzedAt: string;
}

export interface EmailAnalysisInput {
  sender: string;
  replyTo?: string;
  subject: string;
  body: string;
  headers?: string;
}

export interface EmailAuthenticationResult {
  spf: "pass" | "fail" | "softfail" | "neutral" | "unavailable";
  dkim: "pass" | "fail" | "unavailable";
  dmarc: "pass" | "fail" | "unavailable";
}

export interface ExtractedUrlSummary {
  url: string;
  normalizedUrl: string;
  riskScore: number;
  classification: DetectionClassification;
}

export interface EmailAnalysisResult {
  riskScore: number;
  riskLevel: RiskLevel;
  classification: DetectionClassification;
  reasons: string[];
  indicators: DetectionIndicator[];
  extractedUrls: ExtractedUrlSummary[];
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
