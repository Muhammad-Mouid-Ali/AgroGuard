import Link from "next/link";
import type { Source } from "@/lib/rag/answer";
import { documentPath } from "@/lib/rag/document-id";

/** Plain text in which citations such as [1, 2] open the factsheet they stand for. */
export default function CitedText({ text, sources }: { text: string; sources: Source[] }) {
  return text.split(/\s?(\[\d+(?:\s*[,،]\s*\d+)*\])/).map((part, i) => {
    if (i % 2 === 0) return part;
    return (part.match(/\d+/g) ?? []).map((n) => {
      const source = sources.find((s) => s.n === Number(n));
      return source ? <Citation key={`${i}-${n}`} n={n} href={documentPath(source.url)} title={source.title} /> : null;
    });
  });
}

export function Citation({ n, href, title }: { n: React.ReactNode; href: string; title?: string }) {
  return (
    <Link
      href={href}
      title={title}
      aria-label={`Source ${n}${title ? `: ${title}` : ""}`}
      className="mx-0.5 inline-block min-w-5 rounded bg-sprout px-1 text-center text-xs leading-5 font-semibold text-leaf-dark no-underline hover:bg-leaf hover:text-white"
    >
      {n}
    </Link>
  );
}
