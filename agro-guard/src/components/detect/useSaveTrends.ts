"use client";

import { useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { api, today } from "@/lib/api";
import { returnUnsavedCounts, takeUnsavedCounts } from "@/lib/detections";

const EVERY_MS = 4000;

async function send() {
  const deltas = takeUnsavedCounts();
  if (!Object.keys(deltas).length) return;
  try {
    await api("/api/pest-trends", { body: { today: today(), deltas } });
  } catch (err) {
    console.error("[trends]", err);
    returnUnsavedCounts(deltas);
  }
}

/** Adds finds to the weekly chart. Without a session they wait until there is one. */
export function useSaveTrends() {
  const signedIn = useAuth().user !== null;

  useEffect(() => {
    if (!signedIn) return;
    void send();
    const id = window.setInterval(() => void send(), EVERY_MS);
    return () => {
      window.clearInterval(id);
      void send();
    };
  }, [signedIn]);
}
