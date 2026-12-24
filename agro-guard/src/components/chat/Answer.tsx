import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Citation } from "@/components/CitedText";
import SourceList from "@/components/SourceList";
import type { Source } from "@/lib/rag/answer";
import { documentPath } from "@/lib/rag/document-id";

/** Turns [1, 2] into links, so each number opens the factsheet it stands for. */
function linkCitations(text: string, sources: Source[]): string {
  return text.replace(/\s?\[(\d+(?:\s*[,،]\s*\d+)*)\]/g, (whole, list: string) =>
    list
      .split(/[,،]/)
      .map((n) => {
        const source = sources.find((s) => s.n === Number(n));
        return source ? `[${n.trim()}](${documentPath(source.url)})` : "";
      })
      .join("")
  );
}

/** While an answer streams in, its sources are not known yet, so citations are hidden. */
const hideCitations = (text: string) => text.replace(/\s?\[[\d,،\s]*\]?(?=\s|[.,;:]|$)/g, "");

/** True when the first letter of a text is Arabic script. */
const isUrdu = (text: string) => /^[^A-Za-z\u0600-\u06ff]*[\u0600-\u06ff]/.test(text);

export default function Answer({ content, sources }: { content: string; sources?: Source[] }) {
  return (
    <div className="space-y-4">
      <div className="prose-sheet" dir="auto" lang={isUrdu(content) ? "ur" : undefined}>
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            a: ({ href, children }) =>
              href?.startsWith("/library/") ? (
                <Citation
                  n={String(children)}
                  href={href}
                  title={sources?.find((s) => s.n === Number(children))?.title}
                />
              ) : (
                <a href={href} className="link">
                  {children}
                </a>
              ),
          }}
        >
          {sources ? linkCitations(content, sources) : hideCitations(content)}
        </ReactMarkdown>
      </div>
      <SourceList sources={sources} />
    </div>
  );
}

export { isUrdu };
