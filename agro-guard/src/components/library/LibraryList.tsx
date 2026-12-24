"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";

export type Sheet = {
  id: string;
  name: string;
  country: string;
  year: string;
  crops: string[];
  text: string;
};

export default function LibraryList({ sheets, crops }: { sheets: Sheet[]; crops: string[] }) {
  const [query, setQuery] = useState("");
  const [crop, setCrop] = useState("");
  const [country, setCountry] = useState("");
  const countries = useMemo(
    () => [...new Set(sheets.map((s) => s.country).filter(Boolean))].sort(),
    [sheets]
  );

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = sheets.filter((s) => {
    const text = `${s.name} ${s.country} ${s.text}`.toLowerCase();
    return (
      words.every((w) => text.includes(w)) &&
      (!crop || s.crops.includes(crop)) &&
      (!country || s.country === country)
    );
  });

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_12rem]">
        <div className="relative">
          <Search
            size={20}
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-moss"
          />
          <input
            type="search"
            aria-label="Search the factsheets"
            placeholder="Search by pest or disease"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="field pl-10"
          />
        </div>
        <Choice label="Crop" all="All crops" options={crops} value={crop} onChange={setCrop} />
        <Choice label="Country" all="All countries" options={countries} value={country} onChange={setCountry} />
      </div>

      <p role="status" className="mt-5 text-moss">
        {shown.length === sheets.length ? `${sheets.length} factsheets` : `${shown.length} of ${sheets.length} factsheets`}
      </p>

      {shown.length ? (
        <ul className="mt-2 grid gap-x-8 border-t border-line sm:grid-cols-2">
          {shown.map((s) => (
            <li key={s.id} className="border-b border-line">
              <Link
                href={`/library/${s.id}`}
                className="group flex min-h-14 flex-col justify-center px-1 py-3 hover:bg-white"
              >
                <span className="font-semibold underline-offset-4 group-hover:underline">{s.name}</span>
                <span className="text-sm text-moss">{[s.country, s.year].filter(Boolean).join(", ")}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="card mt-4 px-6 py-10 text-center">
          <p className="text-lg font-semibold">No factsheet matches</p>
          <p className="mt-1 text-moss">Try a shorter word, or describe the problem to the assistant.</p>
          <Link href="/chat" className="btn-primary mt-5">
            Ask a question
          </Link>
        </div>
      )}
    </>
  );
}

function Choice({
  label,
  all,
  options,
  value,
  onChange,
}: {
  label: string;
  all: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="field">
      <option value="">{all}</option>
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
}
