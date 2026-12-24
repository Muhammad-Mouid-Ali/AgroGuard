import { effectiveness, MEASURE_NAMES, type FieldRecord } from "@/lib/records";

/** Which kinds of treatment helped, from the reader's own records. */
export default function Effectiveness({ records }: { records: FieldRecord[] }) {
  const rows = effectiveness(records);
  return (
    <section aria-labelledby="worked" className="card p-5">
      <h2 id="worked" className="text-lg font-bold">
        What has worked for you
      </h2>
      {rows.length === 0 ? (
        <p className="mt-2 text-moss">
          Once you note the result of a treatment, this shows which kinds helped.
        </p>
      ) : (
        <>
          <ul className="mt-3 space-y-4">
            {rows.map((r) => (
              <li key={r.measure}>
                <p className="font-semibold">{MEASURE_NAMES[r.measure]}</p>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-sprout" aria-hidden>
                  <div className="h-full rounded-full bg-leaf" style={{ width: `${(r.better / r.total) * 100}%` }} />
                </div>
                <p className="mt-1 text-sm text-moss">
                  Helped {r.better} of {r.total} {r.total === 1 ? "time" : "times"}
                  {r.worse > 0 && `, worse ${r.worse === 1 ? "once" : `${r.worse} times`}`}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-moss">
            Your own notes, not a field trial. Weather and timing play a part too.
          </p>
        </>
      )}
    </section>
  );
}
