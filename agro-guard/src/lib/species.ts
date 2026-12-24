/** What a model label means for a farmer: a common name, and whether it is a pest. */

export type SpeciesInfo = { name: string; role: "pest" | "helpful"; note: string };

const SPECIES: Record<string, SpeciesInfo> = {
  "aphidoletes aphidimyza": {
    name: "Aphid midge",
    role: "helpful",
    note: "its larvae eat aphids.",
  },
  "bombus terrestris": {
    name: "Buff-tailed bumblebee",
    role: "helpful",
    note: "it pollinates crops.",
  },
  "coccinella septempunctata": {
    name: "Seven-spot ladybird",
    role: "helpful",
    note: "it eats aphids.",
  },
  "episyrphus balteatus": {
    name: "Marmalade hoverfly",
    role: "helpful",
    note: "its larvae eat aphids and the adults pollinate.",
  },
  "bradysia difformis": { name: "Fungus gnat", role: "pest", note: "" },
  "halyomorpha halys": { name: "Brown marmorated stink bug", role: "pest", note: "" },
  "myzus persicae": { name: "Green peach aphid", role: "pest", note: "" },
  "nezara viridula": { name: "Southern green stink bug", role: "pest", note: "" },
  "palomena prasina": { name: "Green shield bug", role: "pest", note: "" },
  "rhaphigaster nebulos": { name: "Mottled shield bug", role: "pest", note: "" },
  "rhaphigaster nebulosa": { name: "Mottled shield bug", role: "pest", note: "" },
  "trialeurodes vaporariorum": { name: "Greenhouse whitefly", role: "pest", note: "" },
  "tuta absoluta": { name: "Tomato leafminer", role: "pest", note: "" },
  cicadellidae: { name: "Leafhopper", role: "pest", note: "" },
  locustoidea: { name: "Locust", role: "pest", note: "" },
  miridae: { name: "Plant bug", role: "pest", note: "" },
  limacodidae: { name: "Slug moth caterpillar", role: "pest", note: "" },
  "panonchus citri mcgregor": { name: "Citrus red mite", role: "pest", note: "" },
  "prodenia litura": { name: "Tobacco cutworm", role: "pest", note: "" },
  "dacus dorsalis(hendel)": { name: "Oriental fruit fly", role: "pest", note: "" },
  "scirtothrips dorsalis hood": { name: "Chilli thrips", role: "pest", note: "" },
  "phyllocnistis citrella stainton": { name: "Citrus leafminer", role: "pest", note: "" },
  "icerya purchasi maskell": { name: "Cottony cushion scale", role: "pest", note: "" },
  "lycorma delicatula": { name: "Spotted lanternfly", role: "pest", note: "" },
  "apolygus lucorum": { name: "Green plant bug", role: "pest", note: "" },
  "papilio xuthus": {
    name: "Asian swallowtail butterfly",
    role: "pest",
    note: "Its caterpillars feed on citrus leaves.",
  },
};

/** Labels without an entry come from IP102, a dataset of crop pests. */
export function speciesInfo(label: string): SpeciesInfo {
  return (
    SPECIES[label.trim().toLowerCase().replace(/_/g, " ")] ?? {
      name: label.trim(),
      role: "pest",
      note: "",
    }
  );
}

/** Model scores below this are shown as "not sure" and never raise an alert. */
export const SURE_SCORE = 0.5;
