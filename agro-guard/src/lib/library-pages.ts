import "server-only";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { documentId } from "@/lib/rag/document-id";
import { parseDocument, type LibraryDocument } from "@/lib/rag/documents";

export type LibraryPage = LibraryDocument & {
  id: string;
  /** The title without the country and year that end it. */
  name: string;
  country: string;
  year: string;
};

const DIR = path.join(process.cwd(), "library/docs");

/** Every factsheet, by name. Read while the site is built, not on each visit. */
export function libraryPages(): LibraryPage[] {
  return readdirSync(DIR)
    .filter((f) => f.endsWith(".md"))
    .map((file) => {
      const doc = parseDocument(readFileSync(path.join(DIR, file), "utf8"), file);
      const [, name, country, year] = doc.title.match(/^(.*) \(([^()]+), (\d{4})\)$/) ?? [
        "",
        doc.title,
        "",
        "",
      ];
      return { ...doc, id: documentId(doc.url), name, country, year };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
