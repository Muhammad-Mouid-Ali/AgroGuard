import { GoogleGenerativeAI } from "@google/generative-ai";

let client: GoogleGenerativeAI | null = null;

/** Short, user-safe text for UI (no API keys). */
export function geminiErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    let msg = err.message.replace(/AIza[\w-]{20,}/gi, "[API_KEY]");
    const isQuota = /429|quota|Too Many Requests|RESOURCE_EXHAUSTED/i.test(msg);
    const max = isQuota ? 500 : 220;
    if (msg.length > max) msg = `${msg.slice(0, max)}…`;
    return msg;
  }
  return "Unknown error calling Gemini.";
}

/**
 * Context-specific hint (not a code bug — Google account / project limits).
 */
export function geminiExtraUserHint(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (/429|Too Many Requests|exceeded your current quota|RESOURCE_EXHAUSTED|resource has been exhausted/i.test(raw)) {
    return "This is a Google quota/rate limit, not a wrong API key. Options: wait and retry; enable pay-as-you-go billing for the Gemini API in Google AI Studio / Cloud Console; use a different Google Cloud project and new API key; or shorten chats to use fewer requests. See https://ai.google.dev/gemini-api/docs/rate-limits";
  }
  if (/404|not found|is not found for API version/i.test(raw)) {
    return "Try GEMINI_CHAT_MODEL=gemini-1.5-flash in agro-guard/.env.local and restart npm run dev.";
  }
  if (/401|403|API key not valid|invalid.*key/i.test(raw)) {
    return "Check GEMINI_API_KEY in agro-guard/.env.local (same folder as package.json, not src/) and restart npm run dev.";
  }
  return "Check GEMINI_API_KEY, restart npm run dev, and your Google AI Studio usage limits.";
}

export function getGeminiClient(): GoogleGenerativeAI {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error("GEMINI_API_KEY is not configured");
  }
  if (!client) {
    client = new GoogleGenerativeAI(key);
  }
  return client;
}

/** Chat + streaming (override with GEMINI_CHAT_MODEL). */
export function geminiChatModel(): string {
  return process.env.GEMINI_CHAT_MODEL ?? "gemini-2.5-flash";
}

/** Structured JSON treatment generation (override with GEMINI_TREATMENT_MODEL). */
export function geminiTreatmentModel(): string {
  return process.env.GEMINI_TREATMENT_MODEL ?? "gemini-2.5-flash";
}

function uniqueNonEmpty(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    const x = v.trim();
    if (!x || seen.has(x)) continue;
    seen.add(x);
    out.push(x);
  }
  return out;
}

/** Chat model fallback chain to reduce free-tier quota/model mismatch failures. */
export function geminiChatModelCandidates(): string[] {
  return uniqueNonEmpty([
    process.env.GEMINI_CHAT_MODEL ?? "",
    process.env.GEMINI_CHAT_FALLBACK_MODEL ?? "",
    "gemini-2.5-flash",
    "gemini-1.5-flash",
  ]);
}

/** Treatment model fallback chain (PDF + modals). */
export function geminiTreatmentModelCandidates(): string[] {
  return uniqueNonEmpty([
    process.env.GEMINI_TREATMENT_MODEL ?? "",
    process.env.GEMINI_TREATMENT_FALLBACK_MODEL ?? "",
    "gemini-2.5-flash",
    "gemini-1.5-flash",
  ]);
}
