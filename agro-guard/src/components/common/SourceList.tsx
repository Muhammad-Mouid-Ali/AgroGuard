import type { Source } from "@/lib/rag/answer";

/** The documents behind an answer, numbered to match its citations. */
export default function SourceList({ sources }: { sources?: Source[] }) {
  if (!sources?.length) return null;
  return (
    <div className="mt-3 pt-3 border-t border-tertiary/20 text-xs text-secondary">
      <p className="font-semibold text-primary mb-1">Sources</p>
      <ol className="space-y-1">
        {sources.map((s) => (
          <li key={s.n}>
            [{s.n}]{" "}
            <a
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-tertiary"
            >
              {s.title}
            </a>
            {s.section && `, ${s.section}`} ({s.publisher}, {s.licence})
          </li>
        ))}
      </ol>
    </div>
  );
}
