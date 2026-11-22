/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { z } from "zod";
import { askGeminiVision } from "./vision";

const sampleSchema = z.object({
  merchant: z.string(),
  amount: z.number(),
  date: z.string(),
});

describe("convex/lib/gemini/vision", () => {
  const originalFetch = global.fetch;
  const originalEnv = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.GEMINI_API_KEY = "test-gemini-key";
  });

  afterEach(() => {
    global.fetch = originalFetch;
    process.env.GEMINI_API_KEY = originalEnv;
  });

  it("extracts and validates JSON response from inline image/pdf payload", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: "```json\n{\"merchant\":\"Jollibee\",\"amount\":245.5,\"date\":\"2026-11-20\"}\n```",
                },
              ],
            },
          },
        ],
      }),
    });
    global.fetch = fetchMock as any;

    const result = await askGeminiVision({
      prompt: "Extract receipt fields",
      mimeType: "image/webp",
      base64Data: "UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=",
      schema: sampleSchema,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toEqual({
        merchant: "Jollibee",
        amount: 245.5,
        date: "2026-11-20",
      });
    }

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, reqInit] = fetchMock.mock.calls[0];
    const parsedBody = JSON.parse(reqInit.body);
    expect(parsedBody.generationConfig.maxOutputTokens).toBeGreaterThanOrEqual(4096);
    expect(parsedBody.contents[0].parts[1].inline_data.mime_type).toBe("image/webp");
  });

  it("returns invalid_output error when Gemini returns malformed or schema-invalid JSON", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [{ text: "{\"merchant\":\"Jollibee\",\"amount\":\"not-a-number\"}" }],
            },
          },
        ],
      }),
    }) as any;

    const result = await askGeminiVision({
      prompt: "Extract receipt fields",
      mimeType: "image/jpeg",
      base64Data: "YWJj",
      schema: sampleSchema,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("invalid_output");
    }
  });

  it("returns rate_limited error on HTTP 429 without falling back to text-only Groq", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
    });
    global.fetch = fetchMock as any;

    const result = await askGeminiVision({
      prompt: "Extract receipt fields",
      mimeType: "image/png",
      base64Data: "YWJj",
      schema: sampleSchema,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("rate_limited");
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns timeout error when request aborts after timeoutMs", async () => {
    global.fetch = vi.fn().mockImplementation((_url: string, init: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => {
          const abortErr = new Error("Aborted");
          abortErr.name = "AbortError";
          reject(abortErr);
        });
      });
    }) as any;

    const result = await askGeminiVision({
      prompt: "Extract receipt fields",
      mimeType: "application/pdf",
      base64Data: "YWJj",
      schema: sampleSchema,
      timeoutMs: 25,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("timeout");
    }
  });
});
