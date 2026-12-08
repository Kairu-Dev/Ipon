// convex/lib/gemini.ts
// Centralized helper for interacting with the Gemini API from Convex Actions.

/**
 * Sends a prompt to the Gemini API with a strict 8-second timeout.
 * 
 * @param prompt The exact string to prompt the Gemini model.
 * @returns The raw string response from Gemini, or null if the request failed or timed out.
 */
export async function askGemini(prompt: string): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("GEMINI_API_KEY environment variable is not set.");
    return null;
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey
          },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.1,
              maxOutputTokens: 200 // High token count needed to account for 2.5-flash internal reasoning phase
            },
          }),
        }
      );

      // Gemini rate limited - fall back to Groq
      if (response.status === 429) {
        console.warn("Gemini Insights rate limited (429). Falling back to Groq.");
        return await askGroqInsightsFallback(prompt);
      }

      if (!response.ok) {
        console.error("Failed to fetch from Gemini API", response.status);
        return null;
      }

      const data = await response.json();
      return data.candidates?.[0]?.content?.parts?.[0]?.text || null;
    } finally {
      clearTimeout(timeoutId);
    }
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      console.error("Gemini API request timed out after 8000ms");
    } else {
      console.error("Error calling Gemini API:", err);
    }
    return null;
  }
}

const GROQ_INSIGHTS_MODELS = [
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
] as const;

export async function askGroqInsights(prompt: string): Promise<string | null> {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (!groqKey) {
    console.error("GROQ_API_KEY environment variable is not set.");
    return null;
  }

  let sawRateLimit = false;

  for (const model of GROQ_INSIGHTS_MODELS) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${groqKey}`,
          "Content-Type": "application/json",
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          messages: [{ role: "user", content: prompt }],
          response_format: { type: "json_object" },
          reasoning_effort: "low",
          temperature: 0.1,
          max_completion_tokens: 1024,
        }),
      });

      if (response.status === 429) {
        sawRateLimit = true;
        console.warn(`Groq Insights model ${model} rate limited (429). Trying next free model.`);
        continue;
      }

      if (!response.ok) {
        const errorText = await response.text().catch(() => "unknown");
        console.error(`Groq Insights (${model}) failed`, response.status, errorText);
        continue;
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;
      if (typeof content === "string" && content.trim().length > 0) {
        return content;
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        console.error(`Groq Insights (${model}) timed out after 10000ms`);
      } else {
        console.error(`Error calling Groq Insights (${model}):`, err);
      }
    } finally {
      clearTimeout(timeoutId);
    }
  }

  if (sawRateLimit) {
    throw new Error("RATE_LIMIT");
  }

  return null;
}

async function askGroqInsightsFallback(prompt: string): Promise<string | null> {
  return askGroqInsights(prompt);
}

