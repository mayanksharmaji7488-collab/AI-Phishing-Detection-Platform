import net from "node:net";
import {
  PROTECTED_BRANDS,
  SUSPICIOUS_TLDS,
  SUSPICIOUS_URL_KEYWORDS,
  URL_SHORTENERS,
  isLocalOrInternalHostname,
  isPrivateOrReservedIp,
} from "./rules";
import { calculateRiskScore, classifyScore } from "./scoring";
import type { DetectionIndicator, UrlAnalysisResult } from "./types";

const MAX_URL_LENGTH = 2048;

export class UrlValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UrlValidationError";
  }
}

function extractRegistrableDomain(hostname: string): string {
  const clean = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (net.isIP(clean) !== 0) return clean;
  const parts = clean.split(".").filter(Boolean);
  if (parts.length <= 2) return clean;
  return parts.slice(-2).join(".");
}

export function normalizeAndValidateUrl(rawUrl: string): {
  originalUrl: string;
  normalizedUrl: string;
  parsed: URL;
  hostname: string;
  domain: string;
  isHttps: boolean;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new UrlValidationError("URL is required.");
  }
  if (trimmed.length > MAX_URL_LENGTH) {
    throw new UrlValidationError(
      `URL must not exceed ${MAX_URL_LENGTH} characters.`
    );
  }
  if (/[\s<>"{}|\\^`]/.test(trimmed)) {
    throw new UrlValidationError("URL contains invalid whitespace or unsafe characters.");
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new UrlValidationError(
      "Invalid URL format. Include a valid http:// or https:// protocol."
    );
  }

  const protocol = parsed.protocol.toLowerCase();
  if (protocol !== "http:" && protocol !== "https:") {
    throw new UrlValidationError(
      "Only http:// and https:// protocols are supported."
    );
  }

  if (!parsed.hostname) {
    throw new UrlValidationError("URL must include a valid hostname.");
  }

  const hostname = parsed.hostname.toLowerCase();
  const domain = extractRegistrableDomain(hostname);

  // Normalize URL: lowercase protocol/host, remove default ports and fragment.
  const normalized = new URL(parsed.toString());
  normalized.hostname = hostname;
  normalized.hash = "";
  if (
    (protocol === "http:" && normalized.port === "80") ||
    (protocol === "https:" && normalized.port === "443")
  ) {
    normalized.port = "";
  }

  const normalizedUrl =
    normalized.pathname === "/" && !normalized.search
      ? `${normalized.protocol}//${normalized.host}`
      : normalized.toString();

  return {
    originalUrl: trimmed,
    normalizedUrl,
    parsed: normalized,
    hostname,
    domain,
    isHttps: protocol === "https:",
  };
}

export function analyzeUrl(rawUrl: string): UrlAnalysisResult {
  const { originalUrl, normalizedUrl, parsed, hostname, domain, isHttps } =
    normalizeAndValidateUrl(rawUrl);

  const indicators: DetectionIndicator[] = [];
  const cleanHost = hostname.replace(/^\[|\]$/g, "");
  const isIpHost = net.isIP(cleanHost) !== 0;

  // 1. Protocol indicator (HTTPS alone is not proof of safety; HTTP alone is a weak signal)
  if (!isHttps) {
    indicators.push({
      code: "INSECURE_HTTP_PROTOCOL",
      label: "Unencrypted HTTP Protocol",
      severity: "low",
      weight: 10,
      detail: "URL uses HTTP instead of HTTPS. Transport is unencrypted.",
    });
  }

  // 2. IP-address-based URL & SSRF / private range checks
  if (isIpHost) {
    indicators.push({
      code: "IP_BASED_HOST",
      label: "IP-Address Hostname",
      severity: "high",
      weight: 35,
      detail: `URL uses a raw IP address (${cleanHost}) instead of a domain name.`,
    });
  }

  if (isPrivateOrReservedIp(cleanHost) || isLocalOrInternalHostname(cleanHost)) {
    indicators.push({
      code: "PRIVATE_OR_INTERNAL_HOST",
      label: "Private or Internal Network Target",
      severity: "high",
      weight: 35,
      detail: `Hostname "${hostname}" resolves to a localhost, loopback, or private/reserved range.`,
    });
  }

  // 3. URL shortener detection
  if (URL_SHORTENERS.has(domain) || URL_SHORTENERS.has(hostname)) {
    indicators.push({
      code: "URL_SHORTENER",
      label: "URL Shortening Service",
      severity: "medium",
      weight: 25,
      detail: `Domain "${domain}" is a URL shortener that obscures the final destination.`,
    });
  }

  // 4. Suspicious symbols & encoding
  if (parsed.username || parsed.password || originalUrl.includes("@")) {
    indicators.push({
      code: "AT_SYMBOL_IN_URL",
      label: "Embedded Credentials / '@' Symbol",
      severity: "high",
      weight: 35,
      detail: "URL contains '@' userinfo syntax, commonly used to mask the real destination host.",
    });
  }

  if (hostname.includes("xn--")) {
    indicators.push({
      code: "PUNYCODE_IDN_HOST",
      label: "Punycode / IDN Homograph Indicator",
      severity: "medium",
      weight: 25,
      detail: "Hostname uses Punycode (xn--), which can be abused for homograph lookalike attacks.",
    });
  }

  const encodedMatches = originalUrl.match(/%[0-9a-fA-F]{2}/g);
  if (encodedMatches && encodedMatches.length >= 3) {
    indicators.push({
      code: "HEAVY_URL_ENCODING",
      label: "Excessive Percent-Encoding",
      severity: "medium",
      weight: 15,
      detail: `URL contains ${encodedMatches.length} percent-encoded sequences.`,
    });
  }

  if (originalUrl.length > 100) {
    indicators.push({
      code: "EXCESSIVE_URL_LENGTH",
      label: "Unusually Long URL",
      severity: "low",
      weight: 10,
      detail: `URL length (${originalUrl.length} chars) exceeds typical benign URL lengths.`,
    });
  }

  // 5. Domain structure & suspicious subdomains
  if (!isIpHost) {
    const labels = hostname.split(".").filter(Boolean);
    const subdomainCount = Math.max(0, labels.length - 2);
    if (subdomainCount >= 3) {
      indicators.push({
        code: "DEEP_SUBDOMAIN_STRUCTURE",
        label: "Excessive Subdomain Depth",
        severity: "medium",
        weight: 20,
        detail: `Hostname contains ${subdomainCount} subdomain levels (${hostname}).`,
      });
    }

    const hyphenCount = (hostname.match(/-/g) || []).length;
    if (hyphenCount >= 3) {
      indicators.push({
        code: "EXCESSIVE_HOST_HYPHENS",
        label: "Multiple Hyphens in Hostname",
        severity: "medium",
        weight: 15,
        detail: `Hostname contains ${hyphenCount} hyphens, common in throwaway phishing domains.`,
      });
    }

    // 6. Suspicious TLD
    const tld = labels[labels.length - 1];
    if (tld && SUSPICIOUS_TLDS.has(tld)) {
      indicators.push({
        code: "SUSPICIOUS_TLD",
        label: "High-Risk / Abuse-Prone TLD",
        severity: "medium",
        weight: 20,
        detail: `Top-level domain ".${tld}" is frequently associated with phishing campaigns.`,
      });
    }

    // 7. Brand impersonation & lookalike detection
    const fullLower = `${hostname}${parsed.pathname}`.toLowerCase();
    for (const entry of PROTECTED_BRANDS) {
      const isOfficial = entry.officialDomains.some(
        (official) => domain === official || hostname.endsWith(`.${official}`)
      );
      if (isOfficial) continue;

      const matchesBrandLiteral = fullLower.includes(entry.brand);
      const matchesLookalike = entry.lookalikePatterns.some((re) =>
        re.test(hostname)
      );

      if (matchesLookalike) {
        indicators.push({
          code: "BRAND_TYPOSQUATTING",
          label: `Lookalike Domain (${entry.brand})`,
          severity: "high",
          weight: 40,
          detail: `Hostname "${hostname}" resembles protected brand "${entry.brand}" but is not an official domain.`,
        });
        break;
      } else if (matchesBrandLiteral) {
        indicators.push({
          code: "BRAND_IMPERSONATION",
          label: `Potential Brand Impersonation (${entry.brand})`,
          severity: "high",
          weight: 30,
          detail: `URL references "${entry.brand}" outside of its official domain (${entry.officialDomains.join(", ")}).`,
        });
        break;
      }
    }
  }

  // 8. Suspicious URL keywords
  const lowerPathAndHost = `${hostname}${parsed.pathname}${parsed.search}`.toLowerCase();
  const matchedKeywords = SUSPICIOUS_URL_KEYWORDS.filter((kw) =>
    lowerPathAndHost.includes(kw)
  );
  if (matchedKeywords.length >= 2) {
    indicators.push({
      code: "SUSPICIOUS_URL_KEYWORDS",
      label: "Multiple Credential/Action Keywords",
      severity: "medium",
      weight: 20,
      detail: `URL contains sensitive action keywords: ${matchedKeywords.slice(0, 5).join(", ")}.`,
    });
  } else if (matchedKeywords.length === 1) {
    indicators.push({
      code: "SENSITIVE_URL_KEYWORD",
      label: "Sensitive Action Keyword in URL",
      severity: "low",
      weight: 10,
      detail: `URL contains keyword "${matchedKeywords[0]}".`,
    });
  }

  const rawScore = calculateRiskScore(indicators);
  const { riskScore, riskLevel, classification } = classifyScore(rawScore);

  const reasons =
    indicators.length > 0
      ? indicators.map((ind) => ind.detail)
      : [
          "No suspicious structural patterns, lookalike brand indicators, or high-risk URL signals were detected by heuristic rules.",
        ];

  return {
    originalUrl,
    normalizedUrl,
    protocol: parsed.protocol.replace(":", ""),
    hostname,
    domain,
    isHttps,
    riskScore,
    riskLevel,
    classification,
    reasons,
    indicators,
    analyzedAt: new Date().toISOString(),
  };
}
