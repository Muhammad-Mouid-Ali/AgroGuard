"use client";

import { useId, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/lib/api";
import {
  MEASURE_NAMES,
  MEASURES,
  OUTCOME_NAMES,
  OUTCOMES,
  type FieldRecord,
  type Measure,
  type Outcome,
} from "@/lib/records";
import { speciesInfo } from "@/lib/species";

/** Adds a find, or changes one that exists. */
export default function RecordForm({
  record,
  onSaved,
  onCancel,
}: {
  record?: FieldRecord;
  onSaved: (record: FieldRecord) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const { ensureSession } = useAuth();
  const shownName = record ? speciesInfo(record.pest).name : "";
  const [pest, setPest] = useState(shownName);
  const [crop, setCrop] = useState(record?.crop ?? "");
  const [note, setNote] = useState(record?.note ?? "");
  const [measure, setMeasure] = useState<Measure | "">(record?.measure ?? "");
  const [treatment, setTreatment] = useState(record?.treatment ?? "");
  const [outcome, setOutcome] = useState<Outcome | null>(record?.outcome ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const treated = measure !== "";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await ensureSession();
      const data = await api<{ record: FieldRecord }>(
        record ? `/api/records/${record.id}` : "/api/records",
        {
          method: record ? "PATCH" : "POST",
          body: {
            ...(record && pest === shownName ? {} : { pest }),
            crop,
            note,
            measure: measure || null,
            treatment: treated ? treatment : "",
            outcome: treated ? outcome : null,
          },
        }
      );
      onSaved(data.record);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-pest`} className="label">
            Pest
          </label>
          <input
            id={`${id}-pest`}
            required
            maxLength={80}
            value={pest}
            onChange={(e) => setPest(e.target.value)}
            className="field"
          />
        </div>
        <div>
          <label htmlFor={`${id}-crop`} className="label">
            Crop or field
          </label>
          <input
            id={`${id}-crop`}
            maxLength={60}
            value={crop}
            onChange={(e) => setCrop(e.target.value)}
            placeholder="Cotton, north field"
            className="field"
          />
        </div>
        <div>
          <label htmlFor={`${id}-measure`} className="label">
            What did you try?
          </label>
          <select
            id={`${id}-measure`}
            value={measure}
            onChange={(e) => setMeasure(e.target.value as Measure | "")}
            className="field"
          >
            <option value="">Nothing yet</option>
            {MEASURES.map((m) => (
              <option key={m} value={m}>
                {MEASURE_NAMES[m]}
              </option>
            ))}
          </select>
        </div>
        {treated && (
          <div>
            <label htmlFor={`${id}-treatment`} className="label">
              Which one, and how much?
            </label>
            <input
              id={`${id}-treatment`}
              maxLength={200}
              value={treatment}
              onChange={(e) => setTreatment(e.target.value)}
              placeholder="Neem oil, 5 ml per litre"
              className="field"
            />
          </div>
        )}
      </div>

      {treated && (
        <fieldset>
          <legend className="label">Did it help?</legend>
          <div className="flex flex-wrap gap-2">
            {[null, ...OUTCOMES].map((o) => (
              <label
                key={o ?? "none"}
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-moss/50 bg-white px-4 has-checked:border-leaf has-checked:bg-sprout has-checked:font-semibold has-focus-visible:outline-3 has-focus-visible:outline-mustard-dark"
              >
                <input
                  type="radio"
                  name={`${id}-outcome`}
                  checked={outcome === o}
                  onChange={() => setOutcome(o)}
                  className="accent-leaf"
                />
                {o ? OUTCOME_NAMES[o] : "Too early to say"}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div>
        <label htmlFor={`${id}-note`} className="label">
          Note
        </label>
        <textarea
          id={`${id}-note`}
          rows={2}
          maxLength={500}
          dir="auto"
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
        <button type="submit" disabled={busy} className="btn-primary">
          {busy ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={onCancel} className="btn-quiet">
          Cancel
        </button>
      </div>
    </form>
  );
}
