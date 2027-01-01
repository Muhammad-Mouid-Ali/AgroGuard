"use client";

import Link from "next/link";
import { useState } from "react";
import type { RunStatus } from "@/components/detect/PhotoPanel";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/lib/api";
import { useDetections, type LabelStats } from "@/lib/detections";
import { speciesInfo, SURE_SCORE } from "@/lib/species";

/** What the model found, with the next steps for each find. */
export default function Results({
  status,
  onAdvice,
  adviceFor,
}: {
  status: RunStatus;
  onAdvice: (label: string) => void;
  adviceFor: string | null;
}) {
  const { stats } = useDetections();

  return (
    <section aria-labelledby="results" className="card p-5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
      <h2 id="results" className="text-xl font-bold">
        What the model sees
      </h2>
      <div aria-live="polite">
        {stats.length === 0 ? (
          <p className="mt-2 text-moss">
            {status === "done"
              ? "No known pest so far. The model misses some, so look at the plant yourself too, or ask the assistant to describe the damage."
              : status === "working"
                ? "Working on it…"
                : "Results appear here with a score for each find. Below 50%, treat the name as a guess."}
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {stats.map((s) => (
              <Find
                key={s.label}
                find={s}
                onAdvice={() => onAdvice(s.label)}
                adviceOpen={adviceFor === s.label}
              />
            ))}
          </ul>
        )}
      </div>
      {status === "done" && stats.length === 0 && (
        <Link href="/chat" className="btn-quiet no-print mt-4 w-full">
          Describe it to the assistant
        </Link>
      )}
    </section>
  );
}

function Find({
  find,
  onAdvice,
  adviceOpen,
}: {
  find: LabelStats;
  onAdvice: () => void;
  adviceOpen: boolean;
}) {
  const [form, setForm] = useState<"closed" | "open" | "saved">("closed");
  const info = speciesInfo(find.label);
  const percent = Math.round(find.maxConfidence * 100);
  const sure = find.maxConfidence >= SURE_SCORE;
  const helpful = info.role === "helpful";
  const [tag, tagClass, barClass] = !sure
    ? ["Not sure", "border border-dashed border-doubt bg-doubt-soft text-doubt", "bg-mustard"]
    : helpful
      ? ["Helpful insect", "bg-sprout text-leaf-dark", "bg-leaf"]
      : ["Pest", "bg-pest-soft text-pest", "bg-pest"];

  return (
    <li className="py-4 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg leading-snug font-bold">{info.name}</h3>
          {info.covers ? (
            <p className="text-sm text-moss">This group covers {info.covers}.</p>
          ) : (
            info.name.toLowerCase() !== find.label.toLowerCase() && (
              <p className="text-sm text-moss">Model label: {find.label}</p>
            )
          )}
        </div>
        <span className={`shrink-0 rounded-md px-2 py-0.5 text-sm font-semibold ${tagClass}`}>{tag}</span>
      </div>

      <div className="mt-2 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-sprout" aria-hidden>
          <div className={`h-full rounded-full ${barClass}`} style={{ width: `${percent}%` }} />
        </div>
        <span className="text-sm font-semibold tabular-nums">Score {percent}%</span>
      </div>

      {helpful && sure ? (
        <p className="mt-3">Leave it alone: {info.note}</p>
      ) : (
        <>
          {!sure && (
            <p className="mt-3 text-sm text-moss">
              Compare it with the photos in a factsheet, or take a closer picture.
            </p>
          )}
          {form === "saved" ? (
            <p role="status" className="mt-3">
              Saved.{" "}
              <Link href="/records" className="link">
                Open field records
              </Link>
            </p>
          ) : form === "open" ? (
            <SaveForm find={find} onDone={(saved) => setForm(saved ? "saved" : "closed")} />
          ) : (
            <div className="no-print mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onAdvice}
                aria-expanded={adviceOpen}
                className="btn-primary flex-1 whitespace-nowrap"
              >
                What to do
              </button>
              <button
                type="button"
                onClick={() => setForm("open")}
                className="btn-quiet flex-1 whitespace-nowrap"
              >
                Save to records
              </button>
            </div>
          )}
        </>
      )}
    </li>
  );
}

function SaveForm({ find, onDone }: { find: LabelStats; onDone: (saved: boolean) => void }) {
  const { ensureSession } = useAuth();
  const suggested = speciesInfo(find.label).name;
  const [pest, setPest] = useState(suggested);
  const [crop, setCrop] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = find.label.replace(/\W+/g, "-");

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await ensureSession();
      // A name the reader corrected is no longer the model's, so its score does not apply.
      const corrected = pest.trim() !== suggested;
      await api("/api/records", {
        body: {
          pest: corrected ? pest : find.label,
          ...(corrected ? {} : { confidence: Math.round(find.maxConfidence * 100) }),
          crop,
          note,
        },
      });
      onDone(true);
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="no-print mt-4 space-y-3">
      <div>
        <label htmlFor={`pest-${id}`} className="label">
          Pest (correct it if the model is wrong)
        </label>
        <input
          id={`pest-${id}`}
          required
          maxLength={80}
          value={pest}
          onChange={(e) => setPest(e.target.value)}
          className="field"
        />
      </div>
      <div>
        <label htmlFor={`crop-${id}`} className="label">
          Crop or field
        </label>
        <input
          id={`crop-${id}`}
          maxLength={60}
          value={crop}
          onChange={(e) => setCrop(e.target.value)}
          placeholder="Cotton, north field"
          className="field"
        />
      </div>
      <div>
        <label htmlFor={`note-${id}`} className="label">
          Note
        </label>
        <textarea
          id={`note-${id}`}
          rows={2}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="field"
        />
      </div>
      {error && (
        <p role="alert" className="text-pest">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={saving} className="btn-primary flex-1">
          {saving ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={() => onDone(false)} className="btn-quiet">
          Cancel
        </button>
      </div>
    </form>
  );
}
