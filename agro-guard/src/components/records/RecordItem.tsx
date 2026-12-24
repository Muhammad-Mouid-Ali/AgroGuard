"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import RecordForm from "@/components/records/RecordForm";
import { api } from "@/lib/api";
import { MEASURE_NAMES, OUTCOME_NAMES, type FieldRecord } from "@/lib/records";
import { speciesInfo } from "@/lib/species";

const OUTCOME_STYLE = {
  better: { icon: TrendingUp, className: "bg-sprout text-leaf-dark" },
  same: { icon: Minus, className: "bg-field text-moss" },
  worse: { icon: TrendingDown, className: "bg-pest-soft text-pest" },
};

export default function RecordItem({
  record,
  onChange,
  onDelete,
}: {
  record: FieldRecord;
  onChange: (record: FieldRecord) => void;
  onDelete: () => void;
}) {
  const [mode, setMode] = useState<"view" | "edit" | "confirm">("view");
  const name = speciesInfo(record.pest).name;
  const date = new Date(record.createdAt).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const outcome = record.outcome && OUTCOME_STYLE[record.outcome];

  const remove = async () => {
    try {
      await api(`/api/records/${record.id}`, { method: "DELETE" });
      onDelete();
    } catch (err) {
      toast.error((err as Error).message);
      setMode("view");
    }
  };

  if (mode === "edit") {
    return (
      <li className="card p-5">
        <RecordForm
          record={record}
          onCancel={() => setMode("view")}
          onSaved={(r) => {
            onChange(r);
            setMode("view");
          }}
        />
      </li>
    );
  }

  return (
    <li className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h3 className="text-lg font-bold break-words">{name}</h3>
          <p className="text-moss">
            {[
              record.crop,
              date,
              record.confidence === null ? "added by hand" : `model score ${record.confidence}%`,
            ]
              .filter(Boolean)
              .join(", ")}
          </p>
        </div>
        {outcome && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm font-semibold ${outcome.className}`}
          >
            <outcome.icon size={16} aria-hidden />
            {OUTCOME_NAMES[record.outcome!]}
          </span>
        )}
      </div>

      {record.measure && (
        <p className="mt-3 break-words">
          <span className="font-semibold">Tried:</span>{" "}
          {record.treatment || MEASURE_NAMES[record.measure]}
          {record.treatment && (
            <span className="text-moss"> ({MEASURE_NAMES[record.measure].toLowerCase()})</span>
          )}
        </p>
      )}
      {record.note && (
        <p dir="auto" className="mt-2 break-words whitespace-pre-line">
          {record.note}
        </p>
      )}

      <div className="no-print mt-3 -mb-1 -ml-2 flex items-center gap-1">
        {mode === "confirm" ? (
          <>
            <span className="px-2">Delete this find?</span>
            <SmallButton onClick={() => void remove()} className="text-pest">
              Delete
            </SmallButton>
            <SmallButton onClick={() => setMode("view")}>Keep</SmallButton>
          </>
        ) : (
          <>
            <SmallButton onClick={() => setMode("edit")}>
              {!record.measure ? "Add treatment" : record.outcome ? "Edit" : "Add result"}
            </SmallButton>
            <SmallButton onClick={() => setMode("confirm")}>Delete</SmallButton>
          </>
        )}
      </div>
    </li>
  );
}

function SmallButton({
  onClick,
  className = "text-leaf",
  children,
}: {
  onClick: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-11 rounded-lg px-2 font-semibold hover:bg-field ${className}`}
    >
      {children}
    </button>
  );
}
