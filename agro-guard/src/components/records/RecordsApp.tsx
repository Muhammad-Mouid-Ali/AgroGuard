"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus, Printer } from "lucide-react";
import Effectiveness from "@/components/records/Effectiveness";
import RecordForm from "@/components/records/RecordForm";
import RecordItem from "@/components/records/RecordItem";
import TrendChart from "@/components/records/TrendChart";
import Weather from "@/components/records/Weather";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/lib/api";
import type { FieldRecord } from "@/lib/records";

export default function RecordsApp() {
  const { user, ready } = useAuth();
  const [records, setRecords] = useState<FieldRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const signedIn = user !== null;

  const load = useCallback(async () => {
    setError(null);
    try {
      setRecords((await api<{ records: FieldRecord[] }>("/api/records")).records);
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  useEffect(() => {
    if (ready && signedIn) void load();
  }, [ready, signedIn, load]);

  const list = signedIn ? records : [];
  const waiting = list?.filter((r) => r.treatment && !r.outcome).length ?? 0;

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section aria-labelledby="finds">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="finds" className="text-xl font-bold">
            Finds{list?.length ? ` (${list.length})` : ""}
          </h2>
          <div className="no-print flex gap-2">
            {!!list?.length && (
              <button type="button" onClick={() => window.print()} className="btn-quiet">
                <Printer size={18} aria-hidden /> Print
              </button>
            )}
            {!adding && (
              <button type="button" onClick={() => setAdding(true)} className="btn-primary">
                <Plus size={18} aria-hidden /> Add a find
              </button>
            )}
          </div>
        </div>

        {user?.guest && !!list?.length && (
          <p className="no-print mt-4 rounded-lg border border-dashed border-doubt bg-doubt-soft px-4 py-3">
            Guest records are deleted after a day.{" "}
            <Link href="/signup?from=/records" className="font-semibold underline underline-offset-4">
              Create an account
            </Link>{" "}
            to keep them.
          </p>
        )}
        {waiting > 0 && (
          <p className="no-print mt-4 rounded-lg bg-sprout px-4 py-3">
            {waiting === 1 ? "One treatment has" : `${waiting} treatments have`} no result yet. Open
            the find and note whether it helped.
          </p>
        )}

        {adding && (
          <div className="card mt-4 p-5">
            <RecordForm
              onCancel={() => setAdding(false)}
              onSaved={(r) => {
                setRecords((old) => [r, ...(old ?? [])]);
                setAdding(false);
              }}
            />
          </div>
        )}

        {error ? (
          <p role="alert" className="mt-4 rounded-lg bg-pest-soft px-4 py-3 text-pest">
            {error}{" "}
            <button type="button" onClick={() => void load()} className="font-semibold underline">
              Try again
            </button>
          </p>
        ) : !ready || !list ? (
          <p role="status" className="mt-6 flex items-center gap-2 text-moss">
            <Loader2 size={18} className="animate-spin" aria-hidden /> Loading your records…
          </p>
        ) : list.length === 0 ? (
          !adding && (
            <div className="card mt-4 px-6 py-12 text-center">
              <p className="text-lg font-semibold">No finds yet</p>
              <p className="mx-auto mt-1 max-w-sm text-moss">
                Check a photo and save what the model finds, or add a find by hand.
              </p>
              <Link href="/detect" className="btn-primary mt-5">
                Check a photo
              </Link>
            </div>
          )
        ) : (
          <ul className="mt-4 space-y-3">
            {list.map((r) => (
              <RecordItem
                key={r.id}
                record={r}
                onChange={(next) =>
                  setRecords((old) => old!.map((x) => (x.id === next.id ? next : x)))
                }
                onDelete={() => setRecords((old) => old!.filter((x) => x.id !== r.id))}
              />
            ))}
          </ul>
        )}
      </section>

      <div className="space-y-6">
        <Effectiveness records={list ?? []} />
        <TrendChart signedIn={signedIn} />
        <Weather />
      </div>
    </div>
  );
}
