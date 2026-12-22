import { z } from "zod";

export const urlScanSchema = z
  .object({
    url: z
      .string()
      .trim()
      .min(1, "URL is required.")
      .max(2048, "URL must not exceed 2048 characters."),
  })
  .strict();

export const emailScanSchema = z
  .object({
    sender: z
      .string()
      .trim()
      .min(3, "Sender email address is required.")
      .max(254, "Sender address must not exceed 254 characters."),
    replyTo: z
      .string()
      .trim()
      .max(254, "Reply-To address must not exceed 254 characters.")
      .optional()
      .or(z.literal("")),
    subject: z
      .string()
      .trim()
      .min(1, "Email subject is required.")
      .max(300, "Email subject must not exceed 300 characters."),
    body: z
      .string()
      .trim()
      .min(1, "Email body is required.")
      .max(50000, "Email body must not exceed 50,000 characters."),
    headers: z
      .string()
      .trim()
      .max(10000, "Email headers must not exceed 10,000 characters.")
      .optional()
      .or(z.literal("")),
  })
  .strict();
