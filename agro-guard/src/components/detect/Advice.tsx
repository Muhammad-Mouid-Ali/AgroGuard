"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Printer } from "lucide-react";
import type { PestTreatment } from "@/app/api/ai/pests-treatments/route";
import CitedText from "@/components/CitedText";
import SourceList from "@/components/SourceList";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/lib/api";
import { speciesInfo } from "@/lib/species";

const STEPS = [
  ["safestOption", "Start here", "Farm practice and natural control"],
  ["moderateOption", "If that is not enough", "Milder products"],
  ["strongerOption", "Last resort", "Chemical control"],
] as const;

/** Treatment advice for one pest, gentlest first, with its sources. */
export default function Advice({ label, sure }: { label: string; sure: boolean }) {
  const { ensureSession } = useAuth();
  const [data, setData] = useState<PestTreatment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLElement>(null);
  const name = speciesInfo(label).name;

  const load = useCallback(async () => {
    setError(null);
    try {
      await ensureSession();
      const res = await api<{ results: PestTreatment[] }>("/api/ai/pests-treatments", {
        body: { pests: [{ label }] },
      });
      setData(res.results[0]);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [label, ensureSession]);

  useEffect(() => {
    ref.current?.scrollIntoView({ block: "start" });
    void load();
  }, [load]);

  const steps = data ? STEPS.filter(([key]) => data[key]) : [];

  return (
    <section ref={ref} aria-labelledby="advice" className="mt-8 scroll-mt-20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="advice" className="text-2xl font-bold">
          {name}: what to do
        </h2>
        {data?.status === "ok" && (
          <button type="button" onClick={() => window.print()} className="btn-quiet no-print">
            <Printer size={18} aria-hidden /> Print or save as PDF
          </button>
        )}
      </div>

      {!sure && (
        <p className="mt-3 rounded-lg border border-dashed border-doubt bg-doubt-soft px-4 py-3">
          The model is not sure this is the right pest. Confirm it before you act on this advice.
        </p>
      )}

      {error ? (
        <div role="alert" className="mt-4 rounded-lg bg-pest-soft px-4 py-3 text-pest">
          {error}{" "}
          <button type="button" onClick={() => void load()} className="font-semibold underline">
            Try again
          </button>
        </div>
      ) : !data ? (
        <p role="status" className="mt-4 flex items-center gap-2 text-moss">
          <Loader2 size={18} className="animate-spin" aria-hidden /> Reading the factsheets…
        </p>
      ) : (
        <div className="mt-3 space-y-5">
          <p className="max-w-3xl text-lg">
            <CitedText text={data.description} sources={data.sources} />
          </p>
          {steps.length > 0 && (
            <ol className={`grid gap-4 ${steps.length > 1 ? "md:grid-cols-2" : ""} ${steps.length > 2 ? "lg:grid-cols-3" : ""}`}>
              {steps.map(([key, title, kind]) => (
                <li key={key} className="card p-5">
                  <h3 className="text-lg font-bold">{title}</h3>
                  <p className="text-sm text-moss">{kind}</p>
                  <p className="mt-3 whitespace-pre-line">
                    <CitedText text={data[key]} sources={data.sources} />
                  </p>
                </li>
              ))}
            </ol>
          )}
          {data.status === "no-source" && (
            <Link href="/library" className="btn-quiet">
              Search the library
            </Link>
          )}
          <SourceList sources={data.sources} />
          {data.status === "ok" && (
            <p className="text-sm text-moss">
              Written by AI from the sources above. Some of them are over ten years old. Check with a
              dealer or extension office that a product is still approved, and follow its label.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
