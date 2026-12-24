/** Reading library documents: Markdown files with a small header. */

export type LibraryDocument = {
  title: string;
  url: string;
  publisher: string;
  licence: string;
  /** Who wrote it, when the header says so. */
  credit?: string;
  body: string;
};

export type PassageText = { section: string; text: string };

const REQUIRED = ["title", "url", "publisher", "licence"] as const;
const MAX_WORDS = 180;

/** Parses the `---` header. Source and licence are required, so none can be missed. */
export function parseDocument(raw: string, file: string): LibraryDocument {
  const match = raw.replace(/\r/g, "").match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) throw new Error(`${file}: missing header`);
  const fields = new Map(
    match[1].split("\n").map((line) => {
      const i = line.indexOf(":");
      return [line.slice(0, i).trim(), line.slice(i + 1).trim()] as const;
    })
  );
  for (const key of REQUIRED) {
    if (!fields.get(key)) throw new Error(`${file}: missing "${key}" in header`);
  }
  if (!/^https:\/\//.test(fields.get("url")!)) {
    throw new Error(`${file}: url must start with https://`);
  }
  return {
    title: fields.get("title")!,
    url: fields.get("url")!,
    publisher: fields.get("publisher")!,
    licence: fields.get("licence")!,
    ...(fields.get("credit") ? { credit: fields.get("credit") } : {}),
    body: match[2].trim(),
  };
}

const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;

/**
 * Splits a document at its headings, then packs paragraphs into passages of up to
 * MAX_WORDS. A passage never crosses a heading, so each one stays on one subject.
 */
export function splitIntoPassages(body: string): PassageText[] {
  const out: PassageText[] = [];
  let section = "";
  let current: string[] = [];

  const flush = () => {
    if (current.length) out.push({ section, text: current.join("\n\n") });
    current = [];
  };

  for (const block of body.split(/\n\s*\n|\n(?=#)|(?<=^#[^\n]*)\n/m)) {
    const text = block.trim();
    if (!text) continue;
    const heading = text.match(/^#{1,6}\s+([^\n]+)$/);
    if (heading) {
      flush();
      section = heading[1].trim();
      continue;
    }
    for (const part of splitLong(text)) {
      if (current.length && wordCount(current.join(" ")) + wordCount(part) > MAX_WORDS) {
        flush();
      }
      current.push(part);
    }
  }
  flush();
  return out;
}

/** Breaks one over-long paragraph at sentence ends. */
function splitLong(text: string): string[] {
  if (wordCount(text) <= MAX_WORDS) return [text];
  const parts: string[] = [];
  let current = "";
  for (const sentence of text.split(/(?<=[.!?])\s+|\n/)) {
    if (current && wordCount(current) + wordCount(sentence) > MAX_WORDS) {
      parts.push(current);
      current = "";
    }
    current = current ? `${current} ${sentence}` : sentence;
  }
  if (current) parts.push(current);
  return parts;
}
