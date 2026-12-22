import type {
  DetectionClassification,
  DetectionIndicator,
  RiskLevel,
} from "./types";

/**
 * Documented heuristic scoring thresholds:
 * - 0..24  -> Safe (Low Risk)
 * - 25..59 -> Suspicious (Medium Risk)
 * - 60..100 -> Malicious (High Risk)
 *
 * A single weak indicator (weight < 25) will not elevate a target to Suspicious or Malicious.
 */
export const SCORE_THRESHOLDS = {
  SUSPICIOUS_MIN: 25,
  MALICIOUS_MIN: 60,
} as const;

export function calculateRiskScore(indicators: readonly DetectionIndicator[]): number {
  const total = indicators.reduce((sum, item) => sum + item.weight, 0);
  return Math.max(0, Math.min(100, Math.round(total)));
}

export function classifyScore(score: number): {
  riskScore: number;
  riskLevel: RiskLevel;
  classification: DetectionClassification;
} {
  if (!Number.isFinite(score) || score < 0) {
    return {
      riskScore: 0,
      riskLevel: "Low",
      classification: "Unknown",
    };
  }

  const clamped = Math.min(100, Math.round(score));

  if (clamped >= SCORE_THRESHOLDS.MALICIOUS_MIN) {
    return {
      riskScore: clamped,
      riskLevel: "High",
      classification: "Malicious",
    };
  }

  if (clamped >= SCORE_THRESHOLDS.SUSPICIOUS_MIN) {
    return {
      riskScore: clamped,
      riskLevel: "Medium",
      classification: "Suspicious",
    };
  }

  return {
    riskScore: clamped,
    riskLevel: "Low",
    classification: "Safe",
  };
}
