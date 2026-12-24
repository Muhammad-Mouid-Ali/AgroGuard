/** The address of a document's page in the library, made from where it was published. */
export function documentId(url: string): string {
  const name = new URL(url).pathname.split("/").filter(Boolean).pop() ?? "";
  return name
    .replace(/\.\w+$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
}

export const documentPath = (url: string) => `/library/${documentId(url)}`;
