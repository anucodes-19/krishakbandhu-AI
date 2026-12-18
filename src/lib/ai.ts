import { GoogleGenAI } from "@google/genai";

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== "your_gemini_api_key_here");
}

function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
}

function extractJsonObject<T>(rawText: string): T | null {
  const trimmed = rawText.trim();
  const withoutFences = trimmed
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(withoutFences) as T;
  } catch {
    const start = withoutFences.indexOf("{");
    const end = withoutFences.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(withoutFences.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

const TRANSIENT_RETRY_DELAYS_MS = [1000, 2000];

export function isTransientGeminiError(err: unknown): boolean {
  const status = (err as { status?: number; code?: number })?.status;
  if (status === 429 || status === 503) return true;
  const message = err instanceof Error ? err.message : String(err ?? "");
  return /\b(503|429)\b/.test(message) || /UNAVAILABLE|RESOURCE_EXHAUSTED|high demand/i.test(message);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function generateStructuredJson<T>(params: {
  systemPrompt: string;
  userMessage: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
  inlineImage?: { mimeType: "image/jpeg" | "image/png" | "image/webp"; data: string };
}): Promise<{ ok: true; data: T; rawText: string; attempts: number } | { ok: false; code: "missing_key" | "api_error" | "parse_error"; error: string; attempts: number }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    return {
      ok: false,
      code: "missing_key",
      error:
        "Gemini API key কনফিগার করা হয়নি। .env.local ফাইলে GEMINI_API_KEY যোগ করুন।",
      attempts: 0,
    };
  }

  const ai = new GoogleGenAI({ apiKey });
  const historyBlock =
    params.history && params.history.length > 0
      ? params.history
          .slice(-8)
          .map((m) => `${m.role === "user" ? "Farmer" : "Mati"}: ${m.content}`)
          .join("\n")
      : "";

  const prompt = historyBlock
    ? `RECENT CONVERSATION IN THIS SESSION:\n${historyBlock}\n\nLATEST FARMER MESSAGE:\n${params.userMessage}`
    : params.userMessage;

  const contents = params.inlineImage
    ? [
        {
          role: "user" as const,
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: params.inlineImage.mimeType,
                data: params.inlineImage.data,
              },
            },
          ],
        },
      ]
    : prompt;

  const maxAttempts = 1 + TRANSIENT_RETRY_DELAYS_MS.length; // 1 initial + 2 retries
  let lastErrorMessage = "Unknown Gemini error";

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: getGeminiModel(),
        contents,
        config: {
          systemInstruction: params.systemPrompt,
          temperature: 0.3,
          responseMimeType: "application/json",
        },
      });

      const rawText = response.text ?? "";
      const parsed = extractJsonObject<T>(rawText);
      if (!parsed) {
        return {
          ok: false,
          code: "parse_error",
          error: "Gemini থেকে সঠিক JSON উত্তর পাওয়া যায়নি। আবার চেষ্টা করুন।",
          attempts: attempt,
        };
      }

      return { ok: true, data: parsed, rawText, attempts: attempt };
    } catch (err) {
      lastErrorMessage = err instanceof Error ? err.message : "Unknown Gemini error";
      const canRetry = attempt < maxAttempts && isTransientGeminiError(err);
      if (!canRetry) {
        return {
          ok: false,
          code: "api_error",
          error: `Gemini API ত্রুটি (চেষ্টা ${attempt}/${maxAttempts}): ${lastErrorMessage}`,
          attempts: attempt,
        };
      }
      await sleep(TRANSIENT_RETRY_DELAYS_MS[attempt - 1]);
    }
  }

  return {
    ok: false,
    code: "api_error",
    error: `Gemini API ত্রুটি (চেষ্টা ${maxAttempts}/${maxAttempts}): ${lastErrorMessage}`,
    attempts: maxAttempts,
  };
}
