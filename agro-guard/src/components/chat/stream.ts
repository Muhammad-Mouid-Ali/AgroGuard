import type { Source } from "@/lib/rag/answer";

type Event = { token?: string; done?: boolean; content?: string; sources?: Source[]; error?: string };

/**
 * Sends a question and reports the answer as it grows. Resolves with the final text and its
 * sources, and throws with a message that can be shown.
 */
export async function askQuestion(
  chatId: string,
  question: string,
  onText: (text: string) => void,
  signal: AbortSignal
): Promise<{ content: string; sources: Source[] }> {
  const res = await fetch(`/api/chat/${chatId}/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content: question }),
    signal,
  });
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error ?? "The assistant did not answer. Please try again.");
  }

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop()!;
    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const event = JSON.parse(line.slice(6)) as Event;
      if (event.error) throw new Error(event.error);
      if (event.done) return { content: event.content ?? text, sources: event.sources ?? [] };
      if (event.token) onText((text += event.token));
    }
  }
  throw new Error("The answer was cut off. Please try again.");
}
