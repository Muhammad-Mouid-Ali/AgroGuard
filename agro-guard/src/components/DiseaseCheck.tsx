"use client";

import { useEffect, useState } from "react";
import { ImageUp, Loader2 } from "lucide-react";
import Answer from "@/components/chat/Answer";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/lib/api";
import type { Source } from "@/lib/rag/answer";

type Suggestion = { name?: string; probability?: number };
type Result = {
  result?: { crop?: { suggestions?: Suggestion[] }; disease?: { suggestions?: Suggestion[] } };
};
type AdviceReply = { markdown: string; sources: Source[] };

/** Crop disease suggestions from Kindwise, with advice from the library. */
export default function DiseaseCheck() {
  const { ensureSession } = useAuth();
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState<{ crops: Suggestion[]; diseases: Suggestion[] } | null>(null);
  const [advice, setAdvice] = useState<AdviceReply | null>(null);

  useEffect(() => {
    if (!photo) return;
    return () => URL.revokeObjectURL(photo);
  }, [photo]);

  const check = async (file: File | undefined) => {
    if (!file) return;
    setPhoto(URL.createObjectURL(file));
    setFound(null);
    setAdvice(null);
    setError(null);
    setBusy("Checking the photo…");
    try {
      await ensureSession();
      const form = new FormData();
      form.set("file", file);
      const { result } = await api<Result>("/api/crop-health", { body: form });
      const crops = result?.crop?.suggestions ?? [];
      const diseases = result?.disease?.suggestions ?? [];
      setFound({ crops, diseases });
      if (!crops.length && !diseases.length) return;
      setBusy("Reading the factsheets…");
      setAdvice(await api<AdviceReply>("/api/ai/crop-disease-solutions", { body: { crops, diseases } }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <label className="flex min-h-72 cursor-pointer flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed border-moss/50 bg-white p-6 text-center focus-within:outline-3 focus-within:outline-mustard-dark hover:border-leaf">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- blob: preview of a local file
          <img src={photo} alt="Your photo" className="max-h-80 rounded-lg" />
        ) : (
          <ImageUp size={44} strokeWidth={1.5} className="text-leaf" aria-hidden />
        )}
        <span className="btn-primary">{photo ? "Choose another photo" : "Choose a photo"}</span>
        <span className="text-moss">One leaf or plant in the picture works best. Up to 4 MB.</span>
        <input
          type="file"
          accept="image/*"
          disabled={busy !== null}
          className="sr-only"
          onChange={(e) => {
            void check(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>

      <div className="space-y-6">
        {found && (
          <div className="card grid gap-6 p-5 sm:grid-cols-2">
            <Suggestions title="Crop" items={found.crops} />
            <Suggestions title="Disease" items={found.diseases} />
          </div>
        )}
        {busy && (
          <p role="status" className="flex items-center gap-2 text-moss">
            <Loader2 size={18} className="animate-spin" aria-hidden /> {busy}
          </p>
        )}
        {error && (
          <p role="alert" className="rounded-lg bg-pest-soft px-4 py-3 text-pest">
            {error}
          </p>
        )}
        {advice && (
          <div className="card p-5">
            <Answer content={advice.markdown} sources={advice.sources} />
          </div>
        )}
      </div>
    </div>
  );
}

function Suggestions({ title, items }: { title: string; items: Suggestion[] }) {
  return (
    <section>
      <h2 className="text-lg font-bold">{title}</h2>
      {items.length === 0 ? (
        <p className="text-moss">No match.</p>
      ) : (
        <ul className="mt-1 space-y-1">
          {items.map((s, i) => (
            <li key={i} className="flex justify-between gap-3">
              <span>{s.name}</span>
              <span className="tabular-nums">{Math.round((s.probability ?? 0) * 100)}%</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
