"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import SourceList from "@/components/common/SourceList";
import { useAuth } from "@/contexts/AuthContext";
import type { Source } from "@/lib/rag/answer";
import {
  Loader2,
  MessageSquarePlus,
  Send,
  Leaf,
  PanelLeftClose,
  PanelLeft,
} from "lucide-react";

type ChatListItem = {
  id: string;
  title: string;
  lastMessageAt: string;
  preview: string;
};

type ChatMessage = {
  role: "user" | "assistant" | "system";
  content: string;
  createdAt?: string;
  sources?: Source[];
};

const EXAMPLES = [
  "Tiny green insects jump off my cotton leaves. What should I do?",
  "How do I stop mealybugs climbing my mango trees?",
  "کپاس پر سفید مکھی کا علاج کیا ہے؟",
];

type DoneEvent = { content?: string; sources?: Source[] };

function parseSseBuffer(
  buffer: string,
  onToken: (t: string) => void,
  onDone: (e: DoneEvent) => void,
  onError: (msg: string) => void
): string {
  const lines = buffer.split("\n");
  const rest = lines.pop() ?? "";
  for (const line of lines) {
    if (!line.startsWith("data: ")) continue;
    const raw = line.slice(6).trim();
    if (!raw) continue;
    try {
      const j = JSON.parse(raw) as {
        token?: string;
        done?: boolean;
        error?: string;
      } & DoneEvent;
      if (j.error) onError(j.error);
      if (typeof j.token === "string" && j.token) onToken(j.token);
      if (j.done) onDone(j);
    } catch {
      /* ignore partial */
    }
  }
  return rest;
}

const assistantMarkdownClass =
  "text-sm leading-relaxed text-primary [&_p]:mb-2 [&_p:last-child]:mb-0 " +
  "[&_strong]:font-semibold [&_em]:italic " +
  "[&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 " +
  "[&_li]:my-0.5 [&_li]:pl-0.5 " +
  "[&_h1]:text-lg [&_h1]:font-bold [&_h1]:mt-3 [&_h1]:mb-1 " +
  "[&_h2]:text-base [&_h2]:font-semibold [&_h2]:mt-2 [&_h2]:mb-1 " +
  "[&_h3]:text-sm [&_h3]:font-semibold [&_h3]:mt-2 [&_h3]:mb-1 " +
  "[&_blockquote]:border-l-4 [&_blockquote]:border-tertiary/40 [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:text-secondary " +
  "[&_code]:rounded [&_code]:bg-quaternary/60 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[0.9em] " +
  "[&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-quaternary/40 [&_pre]:p-3 [&_pre]:text-[0.85em] " +
  "[&_a]:text-tertiary [&_a]:underline [&_a]:underline-offset-2 " +
  "[&_table]:w-full [&_table]:text-xs [&_th]:border [&_th]:border-tertiary/30 [&_th]:bg-quaternary/50 [&_th]:px-2 [&_th]:py-1 " +
  "[&_td]:border [&_td]:border-tertiary/20 [&_td]:px-2 [&_td]:py-1";

/** Shown while the assistant message is streaming and empty (waiting for first tokens). */
function AssistantStreamingPlaceholder() {
  return (
    <div
      className="flex items-center gap-3 py-0.5"
      role="status"
      aria-live="polite"
      aria-label="Assistant is thinking"
    >
      <span className="relative flex h-9 w-9 shrink-0">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-tertiary/25 opacity-60" />
        <span className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border-2 border-tertiary/40 bg-white">
          <span className="h-4 w-4 rounded-full border-2 border-tertiary border-t-transparent animate-spin" />
        </span>
      </span>
      <div className="flex flex-col gap-0.5 min-w-0">
        <span className="text-sm font-medium text-primary">Thinking…</span>
        <span className="flex items-center gap-1" aria-hidden>
          {[0, 150, 300].map((delay) => (
            <span
              key={delay}
              className="h-1.5 w-1.5 rounded-full bg-tertiary/70 animate-bounce"
              style={{ animationDelay: `${delay}ms` }}
            />
          ))}
        </span>
      </div>
    </div>
  );
}

function AssistantMessageContent({
  content,
  streaming,
}: {
  content: string;
  streaming: boolean;
}) {
  if (!content.trim() && streaming) {
    return <AssistantStreamingPlaceholder />;
  }
  return (
    <div className={assistantMarkdownClass} dir="auto">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
    </div>
  );
}

export default function AgroChatApp() {
  const { token, ready } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [chats, setChats] = useState<ChatListItem[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [title, setTitle] = useState("New chat");
  const [input, setInput] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [loadingChat, setLoadingChat] = useState(false);
  const [sending, setSending] = useState(false);

  const authHeaders = useCallback(() => {
    const t = token ?? localStorage.getItem("token");
    return {
      Authorization: `Bearer ${t}`,
      "Content-Type": "application/json",
    };
  }, [token]);

  const loadChats = useCallback(async () => {
    if (!token) return;
    setLoadingList(true);
    try {
      const res = await fetch("/api/chat", { headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load chats");
      setChats(data.chats ?? []);
    } catch (e) {
      console.error(e);
      toast.error("Could not load chat history.");
    } finally {
      setLoadingList(false);
    }
  }, [token, authHeaders]);

  const loadChat = useCallback(
    async (id: string) => {
      if (!token) return;
      setLoadingChat(true);
      try {
        const res = await fetch(`/api/chat/${id}`, { headers: authHeaders() });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load chat");
        const c = data.chat;
        setActiveChatId(c.id);
        setTitle(c.title);
        setMessages(
          (c.messages ?? []).map(
            (m: ChatMessage) => ({
              role: m.role,
              content: m.content,
              createdAt: m.createdAt,
              sources: m.sources,
            })
          )
        );
      } catch (e) {
        console.error(e);
        toast.error("Could not open this chat.");
      } finally {
        setLoadingChat(false);
      }
    },
    [token, authHeaders]
  );

  useEffect(() => {
    if (ready && token) void loadChats();
  }, [ready, token, loadChats]);

  /** Opens an empty chat and returns its id, or null when that failed. */
  const newChat = async (): Promise<string | null> => {
    if (!token) return null;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create chat");
      const c = data.chat;
      setChats((prev) => [
        {
          id: c.id,
          title: c.title,
          lastMessageAt: c.lastMessageAt,
          preview: "",
        },
        ...prev,
      ]);
      setActiveChatId(c.id);
      setTitle(c.title);
      setMessages([]);
      return c.id;
    } catch (e) {
      console.error(e);
      toast.error("Could not start a new chat.");
      return null;
    }
  };

  const sendMessage = async (question = input) => {
    const text = question.trim();
    if (!text || !token || sending) return;

    setSending(true);
    const chatId = activeChatId ?? (await newChat());
    if (!chatId) {
      setSending(false);
      return;
    }
    setInput("");

    const userMsg: ChatMessage = {
      role: "user",
      content: text,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);

    setMessages((prev) => [
      ...prev,
      { role: "assistant", content: "", createdAt: new Date().toISOString() },
    ]);

    try {
      const res = await fetch(`/api/chat/${chatId}/messages`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ content: text }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `HTTP ${res.status}`);
      }

      if (!res.body) throw new Error("No response body");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let assembled = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        buf = parseSseBuffer(
          buf,
          (t) => {
            assembled += t;
            setMessages((prev) => {
              const next = [...prev];
              const last = next[next.length - 1];
              if (last?.role === "assistant") {
                next[next.length - 1] = { ...last, content: assembled };
              }
              return next;
            });
          },
          (e) => {
            if (e.content) assembled = e.content;
            setMessages((prev) => {
              const last = prev[prev.length - 1];
              return [...prev.slice(0, -1), { ...last, content: assembled, sources: e.sources }];
            });
          },
          (msg) => toast.error(msg)
        );
      }
      if (buf.trim()) {
        parseSseBuffer(
          `${buf}\n`,
          (t) => {
            assembled += t;
            setMessages((prev) => {
              const next = [...prev];
              const last = next[next.length - 1];
              if (last?.role === "assistant") {
                next[next.length - 1] = { ...last, content: assembled };
              }
              return next;
            });
          },
          (e) => {
            if (e.content) assembled = e.content;
            setMessages((prev) => {
              const last = prev[prev.length - 1];
              return [...prev.slice(0, -1), { ...last, content: assembled, sources: e.sources }];
            });
          },
          (msg) => toast.error(msg)
        );
      }

      void loadChats();
      setChats((prev) =>
        prev.map((c) =>
          c.id === chatId
            ? {
                ...c,
                preview: assembled.slice(0, 80),
                lastMessageAt: new Date().toISOString(),
              }
            : c
        )
      );
    } catch (e) {
      console.error(e);
      toast.error(
        e instanceof Error ? e.message : "Message failed. Please try again."
      );
      setMessages((prev) => {
        const next = [...prev];
        const last = next[next.length - 1];
        if (last?.role === "assistant" && !last.content) next.pop();
        return next;
      });
    } finally {
      setSending(false);
    }
  };

  if (!ready) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-secondary">
        <Loader2 className="animate-spin w-8 h-8" />
      </div>
    );
  }

  if (!token) {
    return (
      <div className="max-w-md mx-auto mt-20 text-center text-primary">
        <p className="font-semibold">Sign in to use Agro-Guard AI</p>
        <p className="text-secondary text-sm mt-2">
          Your conversations are saved to your account.
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-5rem)] pt-20">
      {/* Sidebar */}
      <aside
        className={`${
          sidebarOpen ? "w-72 md:w-80" : "w-0"
        } shrink-0 border-r border-tertiary/30 bg-white/95 backdrop-blur transition-[width] duration-200 overflow-hidden flex flex-col`}
      >
        <div className="p-4 border-b border-tertiary/20 flex flex-col gap-3 min-w-[18rem]">
          <button
            type="button"
            onClick={() => void newChat()}
            className="flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-gradient-to-r from-primary to-secondary text-quaternary font-semibold shadow-md hover:shadow-lg transition"
          >
            <MessageSquarePlus size={20} />
            New chat
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-3 min-w-[18rem]">
          {loadingList ? (
            <div className="flex justify-center py-8">
              <Loader2 className="animate-spin text-tertiary" />
            </div>
          ) : chats.length === 0 ? (
            <p className="text-sm text-secondary text-center py-8 px-2">
              No chats yet. Start one to ask about pests, soil, and crops.
            </p>
          ) : (
            <ul className="space-y-2">
              {chats.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => void loadChat(c.id)}
                    className={`w-full text-left rounded-xl px-3 py-3 border transition ${
                      activeChatId === c.id
                        ? "border-tertiary bg-quaternary/50"
                        : "border-transparent hover:bg-quaternary/30"
                    }`}
                  >
                    <div className="font-semibold text-primary truncate text-sm">
                      {c.title}
                    </div>
                    <div className="text-xs text-secondary truncate mt-0.5">
                      {c.preview || "—"}
                    </div>
                    <div className="text-[10px] text-secondary/60 mt-1">
                      {c.lastMessageAt
                        ? new Date(c.lastMessageAt).toLocaleString()
                        : ""}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 bg-quaternary/40">
        <div className="flex items-center gap-2 px-4 py-3 border-b border-tertiary/20 bg-white/80">
          <button
            type="button"
            aria-label={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
            onClick={() => setSidebarOpen((o) => !o)}
            className="p-2 rounded-lg hover:bg-quaternary/50 text-primary"
          >
            {sidebarOpen ? (
              <PanelLeftClose size={22} />
            ) : (
              <PanelLeft size={22} />
            )}
          </button>
          <Leaf className="text-tertiary shrink-0" size={22} />
          <h1 className="font-bold text-primary truncate text-lg">
            {activeChatId ? title : "Ask Agro-Guard AI"}
          </h1>
        </div>

        <div className="flex-1 px-4 md:px-8 py-6">
          {loadingChat ? (
            <div className="flex justify-center py-20">
              <Loader2 className="animate-spin w-10 h-10 text-tertiary" />
            </div>
          ) : !activeChatId ? (
            <div className="max-w-2xl mx-auto text-center py-16">
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-tertiary to-primary flex items-center justify-center mx-auto mb-6 shadow-lg">
                <Leaf className="text-quaternary w-10 h-10" />
              </div>
              <h2 className="text-3xl font-bold text-primary mb-3">
                Agriculture assistant
              </h2>
              <p className="text-secondary leading-relaxed mb-8">
                Ask about pests, fertilizers, crop diseases, safe treatments, and
                soil health. Answers come from a library of trusted documents and
                show their sources. When the library has no answer, the assistant says so.
              </p>
              <div className="flex flex-col gap-3">
                {EXAMPLES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    dir="auto"
                    disabled={sending}
                    onClick={() => void sendMessage(example)}
                    className="px-5 py-3 rounded-xl bg-white border border-tertiary/40 text-primary hover:border-tertiary transition disabled:opacity-50"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          ) : messages.length === 0 ? (
            <div className="max-w-2xl mx-auto text-center text-secondary py-12">
              Type a question below. Responses stream in as they are generated.
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-4">
              {messages.map((m, i) => (
                <div
                  key={`${i}-${m.role}-${m.content.slice(0, 12)}`}
                  className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-sm ${
                      m.role === "user"
                        ? "bg-gradient-to-r from-primary to-secondary text-quaternary"
                        : "bg-white border border-tertiary/25 text-primary"
                    }`}
                  >
                    {m.role === "assistant" ? (
                      <AssistantMessageContent
                        content={m.content}
                        streaming={sending && i === messages.length - 1}
                      />
                    ) : (
                      <p className="whitespace-pre-wrap text-sm leading-relaxed">
                        {m.content}
                      </p>
                    )}
                    <SourceList sources={m.sources} />
                    {m.createdAt && (
                      <p
                        className={`text-[10px] mt-2 ${
                          m.role === "user"
                            ? "text-quaternary/70"
                            : "text-secondary"
                        }`}
                      >
                        {new Date(m.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-tertiary/20 bg-white/90 p-4 md:p-6">
          <div className="max-w-3xl mx-auto flex gap-3 items-end">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage();
                }
              }}
              disabled={sending}
              placeholder="Ask about pests, disease, fertilizer, soil…"
              rows={2}
              className="flex-1 rounded-2xl border-2 border-tertiary/30 px-4 py-3 text-primary placeholder:text-secondary/50 focus:border-tertiary focus:outline-none resize-none disabled:opacity-50"
            />
            <button
              type="button"
              onClick={() => void sendMessage()}
              disabled={!input.trim() || sending}
              className="shrink-0 px-6 py-3 rounded-2xl bg-gradient-to-r from-tertiary to-primary text-quaternary font-semibold flex items-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed hover:shadow-lg transition"
            >
              {sending ? (
                <Loader2 className="animate-spin w-5 h-5" />
              ) : (
                <Send size={20} />
              )}
              Send
            </button>
          </div>
          <p className="text-center text-xs text-secondary/70 mt-2">
            Enter to send · Shift+Enter new line · Not a substitute for local
            extension services
          </p>
        </div>
      </div>
    </div>
  );
}
