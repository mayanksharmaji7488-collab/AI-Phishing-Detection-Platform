import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { env } from "../config/env";

const chatMessageSchema = z
  .object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(2000),
  })
  .strict();

const chatRequestSchema = z
  .object({
    message: z
      .string()
      .trim()
      .min(1, "Message cannot be empty.")
      .max(2000, "Message must not exceed 2000 characters."),
    history: z.array(chatMessageSchema).max(20).optional().default([]),
  })
  .strict();

export async function sendChatMessage(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.authUser) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    const validation = chatRequestSchema.safeParse(req.body);
    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid chat message.",
        errors: validation.error.flatten(),
      });
      return;
    }

    const apiKey = (env.AI_API_KEY || env.GEMINI_API_KEY || "").trim();
    if (!apiKey) {
      res.status(503).json({
        success: false,
        configured: false,
        message:
          "AI chat provider is not configured. Set AI_API_KEY or GEMINI_API_KEY on the server to activate chat.",
      });
      return;
    }

    const { message, history } = validation.data;
    const systemPrompt = [
      "You are Sclaria Assistant, a helpful cybersecurity assistant inside the Sclaria AI Phishing Detection Platform.",
      `The current user has role "${req.authUser.role}".`,
      "Help with phishing awareness, interpreting URL/email risk indicators, and using platform features.",
      "Never reveal or request passwords, JWT tokens, API keys, or other users' private data.",
    ].join(" ");

    let replyText = "";

    if (env.AI_PROVIDER === "openai") {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: env.AI_MODEL || "gpt-4o-mini",
          messages: [
            { role: "system", content: systemPrompt },
            ...history.map((m) => ({ role: m.role, content: m.content })),
            { role: "user", content: message },
          ],
          temperature: 0.4,
          max_tokens: 600,
        }),
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        res.status(502).json({
          success: false,
          message: "AI provider returned an error. Please try again later.",
        });
        return;
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      replyText = data.choices?.[0]?.message?.content?.trim() || "";
    } else {
      const model = encodeURIComponent(env.AI_MODEL || "gemini-2.5-flash");
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const contents = [
        ...history.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
        { role: "user", parts: [{ text: message }] },
      ];

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: { temperature: 0.4, maxOutputTokens: 600 },
        }),
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        res.status(502).json({
          success: false,
          message: "AI provider returned an error. Please try again later.",
        });
        return;
      }

      const data = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      replyText =
        data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
    }

    if (!replyText) {
      res.status(502).json({
        success: false,
        message: "AI provider returned an empty response.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      reply: replyText,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
}
