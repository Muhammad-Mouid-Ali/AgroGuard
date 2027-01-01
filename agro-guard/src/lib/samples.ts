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
    finds: [{ label: "Armyworm & Cutworm", confidence: 0.61, x1: 0.157, y1: 0.088, x2: 0.957, y2: 0.931 }],
  },
  {
    id: "jassid",
    src: "/samples/jassid.jpg",
    width: 533,
    height: 510,
    shows: "Cotton jassid, a leafhopper",
    credit: "Surender Dalal, CC BY",
    factsheet: sheet("20157800162"),
    finds: [{ label: "Leafhopper & Planthopper", confidence: 0.63, x1: 0.339, y1: 0.288, x2: 0.648, y2: 0.707 }],
  },
  {
    id: "leaf-folder",
    src: "/samples/leaf-folder.jpg",
    width: 351,
    height: 561,
    shows: "Rice leaf folder larva",
    credit: "Merle Shepard, Plantwise, CC BY-SA 4.0",
    factsheet: sheet("20157800175"),
    finds: [{ label: "Rice Leaf Caterpillar", confidence: 0.71, x1: 0.153, y1: 0.047, x2: 0.814, y2: 0.95 }],
  },
  {
    id: "stem-borer",
    src: "/samples/stem-borer.jpg",
    width: 473,
    height: 367,
    shows: "Yellow stem borer moth of rice",
    credit: "Surender Dalal, CC BY",
    factsheet: sheet("20147801439"),
    finds: [{ label: "Rice Stem Borer", confidence: 0.85, x1: 0.037, y1: 0.288, x2: 0.901, y2: 0.796 }],
  },
];
