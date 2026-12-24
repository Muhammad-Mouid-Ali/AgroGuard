/** Calls one of the app's own routes. Throws an Error with a message that can be shown. */
export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const form = init.body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(path, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      headers: init.body === undefined || form ? undefined : { "Content-Type": "application/json" },
      body: form ? (init.body as FormData) : JSON.stringify(init.body),
    });
  } catch {
    throw new Error("No connection. Check your internet and try again.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? "Something went wrong on our side. Please try again.");
  return data as T;
}

/** The reader's calendar day, as YYYY-MM-DD. */
export const today = () => new Date().toLocaleDateString("en-CA");
