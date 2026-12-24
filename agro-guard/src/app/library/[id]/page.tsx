import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import SiteFooter from "@/components/site/SiteFooter";
import { libraryPages } from "@/lib/library-pages";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => libraryPages().map(({ id }) => ({ id }));

async function findSheet(params: Props["params"]) {
  const { id } = await params;
  return libraryPages().find((d) => d.id === id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const sheet = await findSheet(params);
  return { title: sheet?.title };
}

export default async function FactsheetPage({ params }: Props) {
  const sheet = await findSheet(params);
  if (!sheet) notFound();
  return (
    <>
      <main id="main" className="mx-auto w-full max-w-3xl px-4 pt-6 pb-16 sm:px-6 sm:pt-10">
        <Link href="/library" className="link no-print inline-flex min-h-11 items-center">
          All factsheets
        </Link>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{sheet.name}</h1>
        <p className="mt-2 text-lg text-moss">{[sheet.country, sheet.year].filter(Boolean).join(", ")}</p>
        {sheet.year && (
          <p className="mt-5 rounded-lg border border-dashed border-doubt bg-doubt-soft px-4 py-3">
            Written in {sheet.year} for farmers in {sheet.country}. Check that any product it names is
            still approved where you are.
          </p>
        )}
        <article className="prose-sheet mt-6">
          <ReactMarkdown>{sheet.body}</ReactMarkdown>
        </article>
        <div className="no-print mt-10 flex flex-wrap gap-3">
          <Link
            href={`/chat?q=${encodeURIComponent(`How do I manage ${sheet.name}?`)}`}
            className="btn-primary"
          >
            Ask about this
          </Link>
          <a href={sheet.url} className="btn-quiet">
            Original PDF, with photos
          </a>
        </div>
        <p className="mt-8 border-t border-line pt-4 text-sm text-moss">
          {sheet.credit && <>By {sheet.credit}. </>}© CAB International, shared under {sheet.licence}.
          This copy holds the text only, reformatted. Photos and contact details were left out.
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
