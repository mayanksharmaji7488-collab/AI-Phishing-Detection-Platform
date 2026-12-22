import net from "node:net";

export const URL_SHORTENERS = new Set([
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "goo.gl",
  "ow.ly",
  "is.gd",
  "buff.ly",
  "rb.gy",
  "cutt.ly",
  "shorturl.at",
  "tiny.cc",
  "rebrand.ly",
]);

export const SUSPICIOUS_TLDS = new Set([
  "xyz",
  "top",
  "tk",
  "ml",
  "ga",
  "cf",
  "gq",
  "work",
  "click",
  "zip",
  "mov",
  "loan",
  "buzz",
  "rest",
  "monster",
  "icu",
]);

export const PROTECTED_BRANDS: ReadonlyArray<{
  brand: string;
  officialDomains: readonly string[];
  lookalikePatterns: readonly RegExp[];
}> = [
  {
    brand: "paypal",
    officialDomains: ["paypal.com"],
    lookalikePatterns: [/paypa[l1!]/i, /p[a@]ypal/i],
  },
  {
    brand: "microsoft",
    officialDomains: ["microsoft.com", "live.com", "office.com", "outlook.com"],
    lookalikePatterns: [/micr[o0]s[o0]ft/i, /rnicrosoft/i],
  },
  {
    brand: "apple",
    officialDomains: ["apple.com", "icloud.com"],
    lookalikePatterns: [/app[l1]e/i, /ic[l1]oud/i],
  },
  {
    brand: "google",
    officialDomains: ["google.com", "gmail.com", "accounts.google.com"],
    lookalikePatterns: [/g[o0][o0]g[l1]e/i],
  },
  {
    brand: "amazon",
    officialDomains: ["amazon.com", "aws.amazon.com"],
    lookalikePatterns: [/amaz[o0]n/i, /arnazon/i],
  },
  {
    brand: "chase",
    officialDomains: ["chase.com"],
    lookalikePatterns: [/ch[a@]se/i],
  },
  {
    brand: "netflix",
    officialDomains: ["netflix.com"],
    lookalikePatterns: [/netf[l1]ix/i],
  },
  {
    brand: "coinbase",
    officialDomains: ["coinbase.com"],
    lookalikePatterns: [/c[o0]inbase/i],
  },
];

export const SUSPICIOUS_URL_KEYWORDS = [
  "login",
  "signin",
  "sign-in",
  "verify",
  "verification",
  "update",
  "secure",
  "security",
  "account",
  "banking",
  "confirm",
  "wallet",
  "password",
  "suspend",
  "unlock",
  "billing",
  "auth",
  "webscr",
] as const;

export const URGENT_LANGUAGE_PATTERNS: readonly RegExp[] = [
  /\burgent\b/i,
  /\bimmediate action required\b/i,
  /\bact now\b/i,
  /\bwithin 24 hours\b/i,
  /\baccount (will be |has been )?(suspended|locked|terminated|restricted|closed)\b/i,
  /\bunauthorized (access|activity|login|transaction)\b/i,
  /\bfinal notice\b/i,
  /\bsecurity alert\b/i,
];

export const CREDENTIAL_HARVESTING_PATTERNS: readonly RegExp[] = [
  /\bverify your (account|identity|password|credentials|email)\b/i,
  /\bconfirm your (password|pin|ssn|social security|identity|account)\b/i,
  /\breset your password\b/i,
  /\bupdate your (login|credentials|security details)\b/i,
  /\bclick (here|below) to (verify|sign in|login|unlock)\b/i,
  /\benter your (password|otp|passcode|verification code)\b/i,
];

export const PAYMENT_REQUEST_PATTERNS: readonly RegExp[] = [
  /\bwire transfer\b/i,
  /\bgift card(s)?\b/i,
  /\bbitcoin\b|\bcrypto(currency)?\b|\busdt\b/i,
  /\boverdue invoice\b/i,
  /\bpayment (failed|declined|required|pending)\b/i,
  /\bupdate (your )?(billing|payment|credit card) (information|details|method)\b/i,
  /\bdirect deposit\b/i,
];

export const FREE_WEBMAIL_DOMAINS = new Set([
  "gmail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
  "icloud.com",
  "mail.com",
  "yandex.com",
]);

/**
 * Checks whether an IPv4/IPv6 address belongs to private, loopback, link-local, or reserved ranges.
 * Used as an SSRF safeguard and internal-target indicator.
 */
export function isPrivateOrReservedIp(host: string): boolean {
  const clean = host.replace(/^\[|\]$/g, "").toLowerCase();
  const ipVersion = net.isIP(clean);
  if (ipVersion === 0) return false;

  if (ipVersion === 4) {
    const parts = clean.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return false;
    const [a, b] = parts;
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a >= 224) return true; // multicast/reserved
    return false;
  }

  // IPv6 loopback, unspecified, ULA (fc00::/7), link-local (fe80::/10)
  if (clean === "::1" || clean === "::") return true;
  if (clean.startsWith("fc") || clean.startsWith("fd")) return true;
  if (clean.startsWith("fe80")) return true;
  if (clean.startsWith("::ffff:")) {
    return isPrivateOrReservedIp(clean.slice(7));
  }
  return false;
}

export function isLocalOrInternalHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === "localhost" ||
    lower.endsWith(".localhost") ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal") ||
    isPrivateOrReservedIp(lower)
  );
}
