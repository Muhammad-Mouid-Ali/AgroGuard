"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { ArrowUp, History, Loader2, Square, X } from "lucide-react";
import Answer, { isUrdu } from "@/components/chat/Answer";
import ChatHistory, { type ChatSummary } from "@/components/chat/ChatHistory";
import { askQuestion } from "@/components/chat/stream";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/lib/api";
import type { Source } from "@/lib/rag/answer";

type Message = { role: "user" | "assistant"; content: string; sources?: Source[] };

const EXAMPLES = [
  "Tiny green insects jump off my cotton leaves. What should I do?",
  "How do I stop mealybugs climbing my mango trees?",
  "کپاس پر سفید مکھی کا علاج کیا ہے؟",
];
const MAX_QUESTION = 2000;

export default function ChatApp() {
  const { user, ready, ensureSession } = useAuth();
  const suggested = useSearchParams().get("q");
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState(suggested?.slice(0, MAX_QUESTION) ?? "");
  /** The answer so far, or null when nothing is being answered. */
  const [streaming, setStreaming] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ question: string; message: string } | null>(null);
  const [opening, setOpening] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const signedIn = user !== null;
  const busy = streaming !== null;

  const loadChats = useCallback(async () => {
    try {
      setChats((await api<{ chats: ChatSummary[] }>("/api/chat")).chats);
    } catch (err) {
      console.error("[chats]", err);
    }
  }, [setChats]);

  useEffect(() => {
    if (ready && signedIn) void loadChats();
  }, [ready, signedIn, loadChats]);

  useEffect(() => () => abort.current?.abort(), []);

  /** Follows the answer as it grows, unless the reader has scrolled up. */
  useEffect(() => {
    const el = scroller.current;
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 160) el.scrollTop = el.scrollHeight;
  }, [streaming, messages, failed]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight + 2, 180)}px`;
  }, [input]);

  const reset = () => {
    setChatId(null);
    setMessages([]);
    setFailed(null);
    setHistoryOpen(false);
    box.current?.focus();
  };

  const open = async (id: string) => {
    setHistoryOpen(false);
    setOpening(true);
    setFailed(null);
    try {
      const { chat } = await api<{ chat: { messages: Message[] } }>(`/api/chat/${id}`);
      setChatId(id);
      setMessages(chat.messages);
      requestAnimationFrame(() => scroller.current?.scrollTo(0, scroller.current.scrollHeight));
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setOpening(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await api(`/api/chat/${id}`, { method: "DELETE" });
      setChats((old) => old.filter((c) => c.id !== id));
      if (id === chatId) reset();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const ask = async (text: string) => {
    const question = text.trim();
    if (!question || busy) return;
    setInput("");
    setFailed(null);
    setStreaming("");
    setMessages((old) => [...old, { role: "user", content: question }]);
    requestAnimationFrame(() => scroller.current?.scrollTo(0, scroller.current.scrollHeight));

    const controller = new AbortController();
    abort.current = controller;
    let soFar = "";
    try {
      await ensureSession();
      let id = chatId;
      if (!id) {
        id = (await api<{ chat: { id: string } }>("/api/chat", { body: {} })).chat.id;
        setChatId(id);
      }
      const answer = await askQuestion(
        id,
        question,
        (t) => {
          soFar = t;
          setStreaming(t);
        },
        controller.signal
      );
      setMessages((old) => [...old, { role: "assistant", ...answer }]);
      void loadChats();
    } catch (err) {
      if (controller.signal.aborted) {
        setMessages((old) => [
          ...old,
          { role: "assistant", content: soFar ? `${soFar} …` : "Stopped." },
        ]);
      } else {
        console.error("[chat]", err);
        setMessages((old) => old.slice(0, -1));
        setFailed({ question, message: (err as Error).message });
      }
    } finally {
      setStreaming(null);
      abort.current = null;
    }
  };

  const history = (
    <ChatHistory
      chats={chats}
      activeId={chatId}
      disabled={busy}
      onNew={reset}
      onOpen={(id) => void open(id)}
      onDelete={(id) => void remove(id)}
    />
  );
  const empty = messages.length === 0 && !busy && !failed;

  return (
    <main id="main" className="flex h-[calc(100dvh-4rem)]">
      <aside aria-label="Earlier questions" className="hidden w-72 shrink-0 border-r border-line bg-white lg:block">
        {history}
      </aside>

      {historyOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close earlier questions"
            onClick={() => setHistoryOpen(false)}
            className="absolute inset-0 bg-ink/50"
          />
          <aside aria-label="Earlier questions" className="relative flex h-full w-80 max-w-[85vw] flex-col bg-white">
            <button
              type="button"
              aria-label="Close"
              onClick={() => setHistoryOpen(false)}
              className="m-2 -mb-2 grid size-11 place-items-center self-end"
            >
              <X size={22} />
            </button>
            <div className="min-h-0 flex-1">{history}</div>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {chats.length > 0 && (
          <div className="flex justify-between border-b border-line bg-white px-2 lg:hidden">
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="flex min-h-11 items-center gap-2 px-2 font-semibold text-leaf"
            >
              <History size={18} aria-hidden /> Earlier questions
            </button>
            {!empty && (
              <button
                type="button"
                onClick={reset}
                disabled={busy}
                className="min-h-11 px-2 font-semibold text-leaf disabled:opacity-50"
              >
                New
              </button>
            )}
          </div>
        )}

        <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-4 sm:px-6">
          <div className="mx-auto max-w-3xl py-8">
            {opening ? (
              <p role="status" className="flex items-center gap-2 text-moss">
                <Loader2 size={18} className="animate-spin" aria-hidden /> Opening…
              </p>
            ) : empty ? (
              <div className="sm:pt-8">
                <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Ask about your crop</h1>
                <p className="mt-3 max-w-xl text-lg text-moss">
                  Describe the plant and what you see on it. Answers come from{" "}
                  <Link href="/library" className="link">
                    the factsheet library
                  </Link>{" "}
                  and link to it. When the library has nothing, the assistant says so.
                </p>
                <ul className="mt-8 grid gap-3">
                  {EXAMPLES.map((e) => (
                    <li key={e}>
                      <button
                        type="button"
                        dir="auto"
                        lang={isUrdu(e) ? "ur" : undefined}
                        onClick={() => void ask(e)}
                        className="card min-h-14 w-full px-5 py-3 text-start font-medium hover:border-leaf"
                      >
                        {e}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <>
                <h1 className="sr-only">Ask about your crop</h1>
                <ol className="space-y-6">
                  {messages.map((m, i) => (
                    <li key={i}>
                      {m.role === "user" ? (
                        <Question text={m.content} />
                      ) : (
                        <Answer content={m.content} sources={m.sources ?? []} />
                      )}
                    </li>
                  ))}
                  {busy && (
                    <li aria-busy>
                      {streaming ? (
                        <Answer content={streaming} />
                      ) : (
                        <p role="status" className="flex items-center gap-2 text-moss">
                          <Loader2 size={18} className="animate-spin" aria-hidden /> Reading the
                          factsheets…
                        </p>
                      )}
                    </li>
                  )}
                  {failed && (
                    <li className="space-y-4">
                      <Question text={failed.question} />
                      <div role="alert" className="rounded-lg bg-pest-soft px-4 py-3 text-pest">
                        {failed.message}{" "}
                        <button
                          type="button"
                          onClick={() => void ask(failed.question)}
                          className="font-semibold underline"
                        >
                          Ask again
                        </button>
                      </div>
                    </li>
                  )}
                </ol>
              </>
            )}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void ask(input);
          }}
          className="border-t border-line bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6"
        >
          <div className="mx-auto flex max-w-3xl items-end gap-2">
            <textarea
              ref={box}
              rows={1}
              dir="auto"
              aria-label="Your question"
              placeholder="What do you see on the plant?"
              maxLength={MAX_QUESTION}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void ask(input);
                }
              }}
              className="field min-h-12 resize-none py-2.5"
            />
            {busy ? (
              <button
                type="button"
                aria-label="Stop"
                onClick={() => abort.current?.abort()}
                className="btn-quiet size-12 shrink-0 px-0"
              >
                <Square size={18} />
              </button>
            ) : (
              <button
                type="submit"
                aria-label="Ask"
                disabled={!input.trim()}
                className="btn-primary size-12 shrink-0 px-0"
              >
                <ArrowUp size={22} />
              </button>
            )}
          </div>
          <p className="mx-auto mt-2 max-w-3xl text-sm text-moss">
            Written by AI from the factsheets it links to. Check a product&apos;s label before you use it.
          </p>
        </form>
      </div>
    </main>
  );
}

function Question({ text }: { text: string }) {
  return (
    <p
      dir="auto"
      lang={isUrdu(text) ? "ur" : undefined}
      className="ml-auto w-fit max-w-[85%] rounded-xl bg-forest px-4 py-3 break-words whitespace-pre-wrap text-white"
    >
      {text}
    </p>
  );
}
