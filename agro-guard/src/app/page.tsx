import Link from "next/link";
import { TrendingUp } from "lucide-react";
import CitedText from "@/components/CitedText";
import HeroDemo from "@/components/home/HeroDemo";
import SiteFooter from "@/components/site/SiteFooter";
import classes from "@/lib/pest-classes.json";
import { libraryPages } from "@/lib/library-pages";
import { REPO_URL } from "@/lib/site";

const JASSID_SHEET = {
  n: 1,
  title: "Cotton Jassid (Pakistan, 2013)",
  section: "",
  url: "https://factsheetadmin.plantwise.org/Uploads/PDFs/20157800162.pdf",
  publisher: "CABI Plantwise",
  licence: "CC BY-SA 4.0",
};

const FEATURED = [
  "Cotton Whitefly", "Rice leaf folder", "Mango mealybug", "Citrus canker", "Tomato fruit borer",
  "Paddy Blast", "Onion thrips", "Late Blight of Potato",
];

export default function Home() {
  const sheets = libraryPages();
  const featured = FEATURED.flatMap(
    (name) => sheets.find((s) => s.name.toLowerCase() === name.toLowerCase()) ?? []
  );
  const countries = new Set(sheets.map((s) => s.country).filter(Boolean)).size;

  return (
    <>
      <main id="main">
        <section className="bg-forest text-white">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-10 pb-14 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:gap-14 lg:pt-16 lg:pb-20">
            <div>
              <h1 className="text-4xl leading-[1.08] font-bold tracking-tight sm:text-5xl lg:text-6xl">
                Find out what is eating your crop
              </h1>
              <p className="mt-5 max-w-lg text-lg text-white/85 sm:text-xl">
                Take a photo of the insect. AgroGuard suggests what it is, and tells you what to do
                about it from factsheets you can read yourself.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/detect" className="btn-mustard min-h-13 px-7 text-lg">
                  Check a photo
                </Link>
                <Link
                  href="/chat"
                  className="btn min-h-13 border border-white/40 px-7 text-lg text-white hover:bg-white/10"
                >
                  Ask a question
                </Link>
              </div>
              <p className="mt-5 text-white/75">
                Free, with no account needed. Your photos stay on your device.
              </p>
            </div>
            <HeroDemo />
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
          <h2 className="max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
            From a photo to knowing what works in your field
          </h2>
          <div className="mt-10 grid gap-10 lg:grid-cols-3 lg:gap-8">
            <Step
              title="Name the pest"
              text={`The model looks for ${classes.length} kinds of pest in a photo, a video or your camera view. When its score is low, it says it is not sure.`}
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-lg font-bold">Black cutworm</p>
                <span className="rounded-md bg-pest-soft px-2 py-0.5 text-sm font-semibold text-pest">
                  Pest
                </span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-sprout">
                  <div className="h-full w-[62%] rounded-full bg-pest" />
                </div>
                <span className="text-sm font-semibold">Score 62%</span>
              </div>
            </Step>
            <Step
              title="Read what to do"
              text="Advice starts with farm practice and natural enemies. Chemicals come last. Numbers in the text open the factsheet behind them."
            >
              <p>
                <CitedText
                  text="Ladybird beetles and spiders feed on jassids, so do not kill them. Avoid too much fertilizer, because it attracts jassids [1]."
                  sources={[JASSID_SHEET]}
                />
              </p>
            </Step>
            <Step
              title="Record what worked"
              text="Save each find with the treatment you tried. Later, note whether it helped, and see which kinds of treatment work for you."
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-lg font-bold">Leafhopper</p>
                <span className="inline-flex items-center gap-1.5 rounded-md bg-sprout px-2 py-0.5 text-sm font-semibold text-leaf-dark">
                  <TrendingUp size={16} aria-hidden /> Better
                </span>
              </div>
              <p className="mt-2 text-moss">Example: cotton, north field. Tried neem oil spray.</p>
            </Step>
          </div>
        </section>

        <section className="border-y border-line bg-white">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:py-24">
            <div>
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Answers you can trace
              </h2>
              <p className="mt-4 text-lg text-moss">
                The assistant answers from {sheets.length} openly licensed Plantwise factsheets from{" "}
                {countries} countries. When none of them covers your question, it says so and does
                not guess. You can ask in English or Urdu.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/chat" className="btn-primary">
                  Ask a question
                </Link>
                <Link href="/library" className="btn-quiet">
                  Browse the library
                </Link>
              </div>
            </div>
            <ul className="grid content-start border-t border-line sm:grid-cols-2 sm:gap-x-8">
              {featured.map((s) => (
                <li key={s.id} className="border-b border-line">
                  <Link href={`/library/${s.id}`} className="group block py-3.5">
                    <span className="font-semibold underline-offset-4 group-hover:underline">{s.name}</span>
                    <span className="block text-sm text-moss">
                      {s.country}, {s.year}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Where it falls short</h2>
          <div className="mt-6 grid gap-x-12 gap-y-5 text-lg md:grid-cols-2">
            <p>
              The photo model is a hint, not a diagnosis. It scored 0.565 mAP50 on its validation
              images and does worse on photos unlike them. It can also mistake a ladybird or a bee
              for a pest, because it only learned pests.
            </p>
            <p>
              Most factsheets date from 2011 to 2015, so a product they name may no longer be
              approved. No farming expert has reviewed the answers. The measurements, and how they
              were made, are in the{" "}
              <a href={`${REPO_URL}/tree/main/agro-guard#readme`} className="link">
                project&apos;s README
              </a>
              .
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

function Step({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col">
      <div className="card flex min-h-36 flex-col justify-center p-5">{children}</div>
      <h3 className="mt-5 text-xl font-bold">{title}</h3>
      <p className="mt-2 text-moss">{text}</p>
    </div>
  );
}
