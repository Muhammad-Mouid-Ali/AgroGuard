import type { Metadata } from "next";
import LibraryList from "@/components/library/LibraryList";
import Page from "@/components/site/Page";
import { libraryPages } from "@/lib/library-pages";

export const metadata: Metadata = {
  title: "Library",
  description: "Openly licensed Plantwise factsheets on crop pests and diseases.",
};

const CROPS = [
  "Banana", "Beans", "Brinjal", "Cabbage", "Cassava", "Chickpea", "Chilli", "Citrus", "Cotton",
  "Cucurbits", "Groundnut", "Maize", "Mango", "Onion", "Papaya", "Pigeon pea", "Potato", "Rice",
  "Soybean", "Tomato",
];

/** Other words the factsheets use in their titles. */
const ALSO: Record<string, RegExp> = {
  Chickpea: /chickpea|gram (blight|pod|wilt)/i,
  Rice: /rice|paddy|brown planthopper/i,
  Cabbage: /cabbage|cole crops|rape/i,
  Beans: /\bbeans?\b|cowpea/i,
  Potato: /(?<!sweet )potato/i,
  Cucurbits: /cucurbit|pumpkin/i,
  Tomato: /tomato/i,
};

export default function LibraryPage() {
  const sheets = libraryPages().map((d) => ({
    id: d.id,
    name: d.name,
    country: d.country,
    year: d.year,
    crops: CROPS.filter((c) => (ALSO[c] ?? new RegExp(c, "i")).test(d.name)),
    // Enough of the text to find a sheet by its Latin name or first symptoms.
    text: d.body.replace(/[#*\n]+/g, " ").slice(0, 400),
  }));
  return (
    <Page
      title="Library"
      intro={`The ${sheets.length} factsheets that the assistant answers from. They were written for farmers through the Plantwise programme.`}
    >
      <LibraryList sheets={sheets} crops={CROPS.filter((c) => sheets.some((s) => s.crops.includes(c)))} />
    </Page>
  );
}
