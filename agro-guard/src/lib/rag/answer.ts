import type { Hit } from "./search";

/** What the reader sees under an answer. */
export type Source = {
  n: number;
  title: string;
  section: string;
  url: string;
  publisher: string;
  licence: string;
};

export const NO_ANSWER =
  "I could not find this in my library of trusted documents, so I would rather not guess. Please ask your local agricultural extension office, or try naming the crop and the pest.";

/** [1] or [1, 2]. Urdu answers separate the numbers with "،". */
const CITATION = /\s?\[(\d+(?:\s*[,،]\s*\d+)*)\]/g;

export function toSources(hits: Hit[]): Source[] {
  return hits.map(({ passage: p }, i) => ({
    n: i + 1,
    title: p.title,
    section: p.section,
    url: p.url,
    publisher: p.publisher,
    licence: p.licence,
  }));
}

/** Passages as numbered blocks. Angle brackets are removed so text cannot close a block. */
export function passagesBlock(hits: Hit[]): string {
  return hits
    .map(({ passage: p }, i) => {
      const head = `${p.title}${p.section ? `, ${p.section}` : ""}`;
      return `<source n="${i + 1}" title="${head.replace(/[<>"]/g, "")}">\n${p.text.replace(/[<>]/g, "")}\n</source>`;
    })
    .join("\n\n");
}

/** Removes citations to sources that were never supplied. */
export function cleanCitations(text: string, sourceCount: number): string {
  return text.replace(CITATION, (whole, list: string) => {
    const valid = list
      .split(/[,،]/)
      .map((s) => Number(s.trim()))
      .filter((n) => n >= 1 && n <= sourceCount);
    if (!valid.length) return "";
    return `${whole.startsWith(" ") ? " " : ""}[${valid.join(", ")}]`;
  });
}

/** Only the sources an answer actually cites. */
export function citedSources(text: string, sources: Source[]): Source[] {
  const used = new Set(
    [...text.matchAll(CITATION)].flatMap((m) => m[1].split(/[,،]/).map(Number))
  );
  return sources.filter((s) => used.has(s.n));
}
