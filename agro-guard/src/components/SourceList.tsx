import Link from "next/link";
import type { Source } from "@/lib/rag/answer";
import { documentPath } from "@/lib/rag/document-id";

/** The documents behind an answer, numbered to match its citations. */
export default function SourceList({ sources }: { sources?: Source[] }) {
  if (!sources?.length) return null;
  return (
    <div className="border-t border-line pt-3 text-sm">
      <p className="mb-1 font-semibold">Sources</p>
      <ol className="space-y-1">
        {sources.map((s) => (
          <li key={s.n} className="flex gap-2">
            <span className="text-moss tabular-nums">{s.n}</span>
            <span>
              <Link href={documentPath(s.url)} className="link">
                {s.title}
              </Link>{" "}
              <span className="text-moss">
                {s.publisher}, {s.licence}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
