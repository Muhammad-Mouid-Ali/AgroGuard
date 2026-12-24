"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";

export type ChatSummary = { id: string; title: string; lastMessageAt: string };

export default function ChatHistory({
  chats,
  activeId,
  disabled,
  onNew,
  onOpen,
  onDelete,
}: {
  chats: ChatSummary[];
  activeId: string | null;
  disabled: boolean;
  onNew: () => void;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const [confirming, setConfirming] = useState<string | null>(null);
  return (
    <div className="flex h-full flex-col">
      <div className="p-4">
        <button type="button" onClick={onNew} disabled={disabled} className="btn-primary w-full">
          <Plus size={18} aria-hidden /> New question
        </button>
      </div>
      {chats.length === 0 ? (
        <p className="px-4 text-moss">Your questions are kept here.</p>
      ) : (
        <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
          {chats.map((c) => (
            <li key={c.id} className="rounded-lg hover:bg-field has-aria-[current=true]:bg-sprout">
              {confirming === c.id ? (
                <div className="flex min-h-12 items-center gap-1 px-3">
                  <span className="flex-1">Delete this chat?</span>
                  <button
                    type="button"
                    className="min-h-11 px-2 font-semibold text-pest"
                    onClick={() => {
                      setConfirming(null);
                      onDelete(c.id);
                    }}
                  >
                    Delete
                  </button>
                  <button
                    type="button"
                    className="min-h-11 px-2 font-semibold text-leaf"
                    onClick={() => setConfirming(null)}
                  >
                    Keep
                  </button>
                </div>
              ) : (
                <div className="flex items-center">
                  <button
                    type="button"
                    dir="auto"
                    disabled={disabled}
                    aria-current={activeId === c.id}
                    onClick={() => onOpen(c.id)}
                    className="min-h-12 min-w-0 flex-1 truncate px-3 text-start"
                  >
                    {c.title}
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={`Delete chat: ${c.title}`}
                    onClick={() => setConfirming(c.id)}
                    className="grid size-11 shrink-0 place-items-center text-moss hover:text-pest"
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
