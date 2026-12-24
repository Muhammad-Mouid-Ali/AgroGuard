"use client";

import { useEffect, useRef, useState } from "react";
import { Save } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "@/contexts/AuthContext";
import { useDetections } from "@/lib/detections";

export default function SystemLogs() {
  const { log } = useDetections();
  const { token } = useAuth();
  const [saving, setSaving] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (boxRef.current) boxRef.current.scrollTop = boxRef.current.scrollHeight;
  }, [log]);

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/log", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ logs: log.map((l) => `${l.time} ${l.text}`) }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      toast.success("Log saved");
    } catch (err) {
      console.error(err);
      toast.error("Could not save the log.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div
        ref={boxRef}
        className="overflow-y-auto h-[400px] rounded-xl bg-primary text-quaternary p-4 space-y-3 text-sm"
      >
        {log.length === 0 ? (
          <p className="text-quaternary/80 text-center pt-10">
            Nothing yet. Start a detection to see results here.
          </p>
        ) : (
          log.map((l) => (
            <p key={l.id} className="break-words">
              <span className="block text-xs text-quaternary/70">{l.time}</span>
              {l.text}
            </p>
          ))
        )}
      </div>
      <button
        type="button"
        onClick={() => void save()}
        disabled={!log.length || saving}
        className="mt-3 w-full inline-flex items-center justify-center gap-2 py-2 rounded-lg bg-secondary text-white font-semibold hover:bg-primary transition disabled:opacity-40"
      >
        <Save size={16} /> {saving ? "Saving…" : "Save log"}
      </button>
    </div>
  );
}
