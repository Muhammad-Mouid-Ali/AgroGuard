"use client";

import { useEffect, useState, useRef } from "react";
import { Terminal, Clock, Save } from "lucide-react";
import { SERVER_BASE } from "@/lib/api-config";

type LogEntry = {
  time: string;
  text: string;
};

function LogItem({ time, text }: LogEntry) {
  return (
    <div className="relative p-4 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 shadow-md hover:shadow-lg transition-all">
      <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-white/5 rounded-xl pointer-events-none" />

      <div className="relative z-10 flex items-start gap-3">
        <div className="p-2 rounded-lg bg-tertiary/30 flex items-center justify-center">
          <Terminal size={18} className="text-quaternary" />
        </div>

        <div className="flex-1">
          <p className="flex items-center text-xs text-quaternary/80 gap-1">
            <Clock size={14} />
            {time}
          </p>
          <p className="text-quaternary font-medium text-sm mt-1 break-words">
            {text}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function SystemLogs() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sseRef = useRef<EventSource | null>(null);

  // 🔥 SAVE LOGS TO DB FUNCTION
  const saveLogsToDb = async () => {
    const token = localStorage.getItem("token");

    if (!token) {
      alert("User not logged in!");
      return;
    }

    if (logs.length === 0) {
      alert("No logs to save.");
      return;
    }

    try {
      const res = await fetch("/api/log", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          logs: logs.map((l) => `${l.time} — ${l.text}`), // flatten logs
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        alert("Failed to save logs");
        return;
      }

      alert("Logs saved successfully!");
    } catch (err) {
      console.error(err);
      alert("Error saving logs");
    }
  };

  // 🔄 SSE REAL-TIME STREAM
  useEffect(() => {
    const url = `${SERVER_BASE}/stream-logs`;
    let reconnectDelay = 1000;
    let closed = false;

    const connect = () => {
      if (closed) return;

      try {
        const es = new EventSource(url);
        sseRef.current = es;

        es.onmessage = (event) => {
          const raw = (event.data || "").trim();
          if (!raw) return;

          const marker = "INFO:AGROGUARD:";
          let text = raw.includes(marker) ? raw.split(marker)[1].trim() : raw;

          const entry: LogEntry = {
            time: new Date().toLocaleTimeString(),
            text,
          };

          setLogs((prev) => [...prev, entry].slice(-300)); // keep last 300 logs
          reconnectDelay = 1000;
        };

        es.onerror = () => {
          es.close();
          sseRef.current = null;

          if (!closed) {
            setTimeout(connect, reconnectDelay);
            reconnectDelay = Math.min(reconnectDelay * 2, 30000);
          }
        };
      } catch (err) {
        console.error("SSE Error:", err);
      }
    };

    connect();

    return () => {
      closed = true;
      if (sseRef.current) sseRef.current.close();
    };
  }, []);

  // Auto-scroll
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className="bg-gradient-to-b from-primary to-secondary rounded-3xl shadow-xl border border-white/20 overflow-hidden flex flex-col h-full w-full">
      {/* Header */}
      <div className="p-5 border-b border-white/20 bg-gradient-to-r from-secondary/60 to-primary/20 backdrop-blur-lg flex justify-between items-center">
        <h3 className="text-quaternary font-semibold flex items-center gap-2 text-lg">
          <Terminal size={20} /> System Logs
        </h3>

        <button
          onClick={saveLogsToDb}
          disabled={logs.length === 0}
          className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-sm rounded-lg transition disabled:opacity-40 shadow-md"
        >
          <Save size={16} /> Save to DB
        </button>
      </div>

      {/* Logs Container */}
      <div
        ref={containerRef}
        className="overflow-y-auto p-4 space-y-4 bg-primary/40 backdrop-blur-xl h-[400px] sm:h-[500px] md:h-[600px] scrollbar-hide"
      >
        {logs.length === 0 ? (
          <p className="text-quaternary/70 text-sm text-center pt-10">
            No logs yet. Run a detection to start receiving logs.
          </p>
        ) : (
          logs.map((log, index) => (
            <LogItem key={index} time={log.time} text={log.text} />
          ))
        )}
      </div>
    </div>
  );
}
