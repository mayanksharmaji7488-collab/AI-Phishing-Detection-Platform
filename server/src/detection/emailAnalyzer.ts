import {
  CREDENTIAL_HARVESTING_PATTERNS,
  FREE_WEBMAIL_DOMAINS,
  PAYMENT_REQUEST_PATTERNS,
  PROTECTED_BRANDS,
  URGENT_LANGUAGE_PATTERNS,
} from "./rules";
import { calculateRiskScore, classifyScore } from "./scoring";
import type {
  DetectionIndicator,
  EmailAnalysisInput,
  EmailAnalysisResult,
  EmailAuthenticationResult,
  ExtractedUrlSummary,
} from "./types";
import { analyzeUrl } from "./urlAnalyzer";

function extractEmailDomain(address: string): {
  email: string;
  domain: string;
} {
  const angleMatch = address.match(/<([^>]+)>/);
  const cleanEmail = (angleMatch ? angleMatch[1] : address)
    .trim()
    .toLowerCase();
  const atIndex = cleanEmail.lastIndexOf("@");
  const domain = atIndex >= 0 ? cleanEmail.slice(atIndex + 1).trim() : "";
  return { email: cleanEmail, domain };
}

function parseEmailAuthHeaders(
  headersText?: string
): EmailAuthenticationResult {
  if (!headersText || !headersText.trim()) {
    return {
      spf: "unavailable",
      dkim: "unavailable",
      dmarc: "unavailable",
    };
  }

  const lower = headersText.toLowerCase();

  let spf: EmailAuthenticationResult["spf"] = "unavailable";
  if (/\bspf=pass\b/.test(lower) || /received-spf:\s*pass\b/.test(lower)) {
    spf = "pass";
  } else if (/\bspf=fail\b/.test(lower) || /received-spf:\s*fail\b/.test(lower)) {
    spf = "fail";
  } else if (/\bspf=softfail\b/.test(lower) || /received-spf:\s*softfail\b/.test(lower)) {
    spf = "softfail";
  } else if (/\bspf=neutral\b/.test(lower)) {
    spf = "neutral";
  }

  let dkim: EmailAuthenticationResult["dkim"] = "unavailable";
  if (/\bdkim=pass\b/.test(lower)) {
    dkim = "pass";
  } else if (/\bdkim=fail\b/.test(lower)) {
    dkim = "fail";
  }

  let dmarc: EmailAuthenticationResult["dmarc"] = "unavailable";
  if (/\bdmarc=pass\b/.test(lower)) {
    dmarc = "pass";
  } else if (/\bdmarc=fail\b/.test(lower)) {
    dmarc = "fail";
  }

  return { spf, dkim, dmarc };
}

function extractUrlsFromText(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s<>"')]+/gi) || [];
  const cleaned = matches.map((u) => u.replace(/[.,;:!?]+$/, ""));
  return Array.from(new Set(cleaned)).slice(0, 20);
}

export function analyzeEmail(input: EmailAnalysisInput): EmailAnalysisResult {
  const indicators: DetectionIndicator[] = [];

  const senderParsed = extractEmailDomain(input.sender);
  const replyToParsed = input.replyTo?.trim()
    ? extractEmailDomain(input.replyTo)
    : undefined;

  const replyToMismatch = Boolean(
    replyToParsed &&
      replyToParsed.domain &&
      senderParsed.domain &&
      replyToParsed.domain !== senderParsed.domain
  );

  // 1. Sender vs Reply-To mismatch
  if (replyToMismatch && replyToParsed) {
    indicators.push({
      code: "SENDER_REPLYTO_MISMATCH",
      label: "Sender & Reply-To Domain Mismatch",
      severity: "high",
      weight: 30,
      detail: `Sender domain (${senderParsed.domain}) differs from Reply-To domain (${replyToParsed.domain}).`,
    });
  }

  // 2. Authentication headers analysis (never claim pass if unavailable)
  const authentication = parseEmailAuthHeaders(input.headers);
  if (authentication.spf === "fail" || authentication.spf === "softfail") {
    indicators.push({
      code: "SPF_AUTH_FAILURE",
      label: `SPF Authentication ${authentication.spf.toUpperCase()}`,
      severity: "high",
      weight: 25,
      detail: `Email headers report SPF=${authentication.spf}.`,
    });
  }
  if (authentication.dkim === "fail") {
    indicators.push({
      code: "DKIM_AUTH_FAILURE",
      label: "DKIM Signature Failed",
      severity: "high",
      weight: 25,
      detail: "Email headers report DKIM=fail.",
    });
  }
  if (authentication.dmarc === "fail") {
    indicators.push({
      code: "DMARC_AUTH_FAILURE",
      label: "DMARC Policy Failed",
      severity: "high",
      weight: 30,
      detail: "Email headers report DMARC=fail.",
    });
  }

  // 3. Combined text analysis (subject + body)
  const combinedText = `${input.subject}\n${input.body}`;

  const urgentHits = URGENT_LANGUAGE_PATTERNS.filter((re) =>
    re.test(combinedText)
  );
  if (urgentHits.length > 0) {
    indicators.push({
      code: "URGENT_THREATENING_LANGUAGE",
      label: "Urgent or Threatening Language",
      severity: urgentHits.length >= 2 ? "high" : "medium",
      weight: urgentHits.length >= 2 ? 25 : 15,
      detail:
        "Message uses urgency or account-suspension threats to pressure immediate action.",
    });
  }

  const credentialHits = CREDENTIAL_HARVESTING_PATTERNS.filter((re) =>
    re.test(combinedText)
  );
  if (credentialHits.length > 0) {
    indicators.push({
      code: "CREDENTIAL_HARVESTING_LANGUAGE",
      label: "Credential-Harvesting Language",
      severity: "high",
      weight: 30,
      detail:
        "Message requests password verification, login confirmation, or sensitive credentials.",
    });
  }

  const paymentHits = PAYMENT_REQUEST_PATTERNS.filter((re) =>
    re.test(combinedText)
  );
  if (paymentHits.length > 0) {
    indicators.push({
      code: "SUSPICIOUS_PAYMENT_REQUEST",
      label: "Suspicious Payment or Billing Request",
      severity: "high",
      weight: 25,
      detail:
        "Message references wire transfers, gift cards, cryptocurrency, or urgent billing updates.",
    });
  }

  // 4. Brand impersonation in sender/subject vs sender domain
  const senderAndSubject = `${input.sender} ${input.subject}`.toLowerCase();
  for (const entry of PROTECTED_BRANDS) {
    if (senderAndSubject.includes(entry.brand)) {
      const isOfficialSender = entry.officialDomains.some(
        (d) =>
          senderParsed.domain === d || senderParsed.domain.endsWith(`.${d}`)
      );
      if (!isOfficialSender) {
        const isFreeMail = FREE_WEBMAIL_DOMAINS.has(senderParsed.domain);
        indicators.push({
          code: "BRAND_SENDER_IMPERSONATION",
          label: `Impersonation Indicator (${entry.brand})`,
          severity: "high",
          weight: isFreeMail ? 35 : 25,
          detail: `Message references "${entry.brand}" but originates from non-official domain "${senderParsed.domain || "unknown"}".`,
        });
        break;
      }
    }
  }

  // 5. Embedded URL analysis
  const rawUrls = extractUrlsFromText(combinedText);
  const extractedUrls: ExtractedUrlSummary[] = [];

  let highestUrlScore = 0;
  for (const rawUrl of rawUrls) {
    try {
      const urlResult = analyzeUrl(rawUrl);
      extractedUrls.push({
        url: urlResult.originalUrl,
        normalizedUrl: urlResult.normalizedUrl,
        riskScore: urlResult.riskScore,
        classification: urlResult.classification,
      });
      if (urlResult.riskScore > highestUrlScore) {
        highestUrlScore = urlResult.riskScore;
      }
    } catch {
      // Ignore unparseable URL fragments extracted from prose.
    }
  }

  if (highestUrlScore >= 60) {
    indicators.push({
      code: "MALICIOUS_EMBEDDED_URL",
      label: "High-Risk Embedded URL",
      severity: "high",
      weight: 35,
      detail: `Email contains an embedded URL scored ${highestUrlScore}/100.`,
    });
  } else if (highestUrlScore >= 25) {
    indicators.push({
      code: "SUSPICIOUS_EMBEDDED_URL",
      label: "Suspicious Embedded URL",
      severity: "medium",
      weight: 20,
      detail: `Email contains an embedded URL scored ${highestUrlScore}/100.`,
    });
  }

  const rawScore = calculateRiskScore(indicators);
  const { riskScore, riskLevel, classification } = classifyScore(rawScore);

  const reasons =
    indicators.length > 0
      ? indicators.map((ind) => ind.detail)
      : [
          "No phishing indicators, credential-harvesting patterns, or suspicious embedded URLs were detected by heuristic rules.",
        ];

  return {
    riskScore,
    riskLevel,
    classification,
    reasons,
    indicators,
    extractedUrls,
    senderAnalysis: {
      senderAddress: senderParsed.email,
      senderDomain: senderParsed.domain,
      ...(replyToParsed
        ? {
            replyToAddress: replyToParsed.email,
            replyToDomain: replyToParsed.domain,
          }
        : {}),
      replyToMismatch,
      authentication,
    },
    analyzedAt: new Date().toISOString(),
  };
}
