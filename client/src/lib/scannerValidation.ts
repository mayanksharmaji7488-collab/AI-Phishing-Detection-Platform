export function validateUrlInput(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return "Please enter a URL to scan.";
  if (trimmed.length > 2048) return "URL must not exceed 2048 characters.";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "Only http:// and https:// URLs are supported.";
    }
    if (!parsed.hostname) return "URL must contain a valid hostname.";
    return null;
  } catch {
    return "Enter a valid URL including http:// or https://.";
  }
}

export function validateEmailInput(input: {
  sender: string;
  subject: string;
  body: string;
}): string | null {
  if (!input.sender.trim() || !input.sender.includes("@")) {
    return "Please enter a valid sender email address.";
  }
  if (!input.subject.trim()) {
    return "Please enter the email subject.";
  }
  if (!input.body.trim()) {
    return "Please enter the email body content to analyze.";
  }
  if (input.body.length > 50000) {
    return "Email body must not exceed 50,000 characters.";
  }
  return null;
}
