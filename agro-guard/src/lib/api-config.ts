/**
 * Python model-backend URLs.
 *
 * In the **browser**, we use the Next.js rewrite `/api/model-backend/*` → FastAPI.
 * That avoids CORS and Chrome "Private network access" / "Failed to fetch" when
 * the app is opened as http://localhost:3000 but the API was http://127.0.0.1:8000.
 *
 * On the **server** (Route Handlers, RSC), use the direct URL below.
 */
const direct =
  typeof process !== "undefined" && process.env.NEXT_PUBLIC_API_URL
    ? process.env.NEXT_PUBLIC_API_URL.replace(/\/$/, "")
    : "http://127.0.0.1:8000";

/** Direct FastAPI base (server-side or tools). */
export const MODEL_BACKEND_DIRECT = direct;

/**
 * Base URL for client `fetch` / `EventSource` — same-origin proxy in the browser.
 */
export const SERVER_BASE =
  typeof window !== "undefined" ? "/api/model-backend" : direct;

/** WebSocket must hit FastAPI directly (not through Next rewrite). */
export function getDetectWebSocketUrl(): string {
  const explicit =
    typeof process !== "undefined" && process.env.NEXT_PUBLIC_WS_URL
      ? process.env.NEXT_PUBLIC_WS_URL.replace(/\/$/, "")
      : null;
  if (explicit) return `${explicit}/ws/detect`;
  const u = direct.replace(/^http:/, "ws:").replace(/^https:/, "wss:");
  return `${u}/ws/detect`;
}
