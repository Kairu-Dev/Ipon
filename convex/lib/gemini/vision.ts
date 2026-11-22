import { z } from "zod";

export type GeminiVisionErrorReason =
  | "missing_key"
  | "rate_limited"
  | "timeout"
  | "http_error"
  | "invalid_output";

export type GeminiVisionResult<T> =
  | { ok: true; data: T }
  | { ok: false; reason: GeminiVisionErrorReason };

export interface GeminiVisionRequest<T> {
  prompt: string;
  mimeType: string;
  base64Data: string;
  schema: z.ZodType<T>;
  timeoutMs?: number;
  maxOutputTokens?: number;
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

/**
 * Ephemeral Gemini multimodal vision helper.
 * Sends inline base64 image/PDF payload to Gemini and validates structured JSON output with Zod.
 * Never logs raw image bytes or extracted raw text content, and does not fall back to text-only Groq.
 */
export async function askGeminiVision<T>(
  request: GeminiVisionRequest<T>
): Promise<GeminiVisionResult<T>> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return { ok: false, reason: "missing_key" };
  }

  const timeoutMs = request.timeoutMs ?? 25000;
  const maxOutputTokens = request.maxOutputTokens ?? 8192;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const cleanBase64 = request.base64Data.replace(/^data:[^;]+;base64,/, "");

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: request.prompt },
                {
                  inline_data: {
                    mime_type: request.mimeType,
                    data: cleanBase64,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens,
            responseMimeType: "application/json",
          },
        }),
      }
    );

    if (response.status === 429) {
      return { ok: false, reason: "rate_limited" };
    }

    if (!response.ok) {
      return { ok: false, reason: "http_error" };
    }

    const payload = await response.json();
    const rawText: unknown =
      payload?.candidates?.[0]?.content?.parts?.find(
        (p: { text?: string }) => typeof p?.text === "string"
      )?.text;

    if (typeof rawText !== "string" || !rawText.trim()) {
      return { ok: false, reason: "invalid_output" };
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(stripJsonCodeFences(rawText));
    } catch {
      return { ok: false, reason: "invalid_output" };
    }

    const validated = request.schema.safeParse(parsedJson);
    if (!validated.success) {
      return { ok: false, reason: "invalid_output" };
    }

    return { ok: true, data: validated.data };
  } catch (err) {
    if ((err as Error)?.name === "AbortError") {
      return { ok: false, reason: "timeout" };
    }
    return { ok: false, reason: "http_error" };
  } finally {
    clearTimeout(timeoutId);
  }
}
