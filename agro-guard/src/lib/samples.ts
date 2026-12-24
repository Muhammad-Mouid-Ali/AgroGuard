import type { LabelledBox } from "@/lib/pest-model";

/** Photos to try the pest model on. All come from factsheets in the library. */
export type Sample = {
  id: string;
  src: string;
  width: number;
  height: number;
  /** What the factsheet says the photo shows. */
  shows: string;
  credit: string;
  factsheet: string;
  /** What the app's own model finds in it, so the home page need not run the model. */
  finds: Pick<LabelledBox, "label" | "confidence" | "x1" | "y1" | "x2" | "y2">[];
};

const sheet = (id: string) => `https://factsheetadmin.plantwise.org/Uploads/PDFs/${id}.pdf`;

export const SAMPLES: Sample[] = [
  {
    id: "cutworm",
    src: "/samples/cutworm.jpg",
    width: 600,
    height: 400,
    shows: "Cutworm larva",
    credit: "J. Porter, Plantwise, CC BY-SA 4.0",
    factsheet: sheet("20157800046"),
    finds: [{ label: "black cutworm", confidence: 0.62, x1: 0.192, y1: 0.047, x2: 0.928, y2: 0.914 }],
  },
  {
    id: "jassid",
    src: "/samples/jassid.jpg",
    width: 533,
    height: 510,
    shows: "Cotton jassid, a leafhopper",
    credit: "Surender Dalal, CC BY",
    factsheet: sheet("20157800162"),
    finds: [{ label: "Cicadellidae", confidence: 0.47, x1: 0.355, y1: 0.302, x2: 0.616, y2: 0.73 }],
  },
  {
    id: "leaf-folder",
    src: "/samples/leaf-folder.jpg",
    width: 351,
    height: 561,
    shows: "Rice leaf folder larva",
    credit: "Merle Shepard, Plantwise, CC BY-SA 4.0",
    factsheet: sheet("20157800175"),
    finds: [{ label: "rice leaf roller", confidence: 0.55, x1: 0.109, y1: 0.083, x2: 0.912, y2: 0.983 }],
  },
  {
    id: "grasshopper",
    src: "/samples/grasshopper.jpg",
    width: 1115,
    height: 781,
    shows: "Rice grasshopper",
    credit: "NBAII, Plantwise, CC BY-SA 4.0",
    factsheet: sheet("20157800174"),
    finds: [{ label: "Locustoidea", confidence: 0.47, x1: 0.269, y1: 0.324, x2: 0.793, y2: 0.9 }],
  },
];
