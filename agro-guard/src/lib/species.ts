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
  "rice leaf roller": { name: "Rice leaf folder", role: "pest", note: "" },
  "potosiabre vitarsis": { name: "White-spotted flower chafer", role: "pest", note: "" },
  "penthaleus major": { name: "Winter grain mite", role: "pest", note: "" },
  "therioaphis maculata buckton": { name: "Spotted alfalfa aphid", role: "pest", note: "" },
  "odontothrips loti": { name: "Lucerne thrips", role: "pest", note: "" },
  "pieris canidia": { name: "Indian cabbage white", role: "pest", note: "" },
  "viteus vitifoliae": { name: "Grape phylloxera", role: "pest", note: "" },
  "colomerus vitis": { name: "Grape erineum mite", role: "pest", note: "" },
  "brevipoalpus lewisi mcgregor": { name: "Citrus flat mite", role: "pest", note: "" },
  "polyphagotars onemus latus": { name: "Broad mite", role: "pest", note: "" },
  "pseudococcus comstocki kuwana": { name: "Comstock mealybug", role: "pest", note: "" },
  ampelophaga: { name: "Vine hawk-moth", role: "pest", note: "" },
  xylotrechus: { name: "Grape borer beetle", role: "pest", note: "" },
  "cicadella viridis": { name: "Green leafhopper", role: "pest", note: "" },
  "erythroneura apicalis": { name: "Grape leafhopper", role: "pest", note: "" },
  "unaspis yanonensis": { name: "Arrowhead scale", role: "pest", note: "" },
  "ceroplastes rubens": { name: "Red wax scale", role: "pest", note: "" },
  "chrysomphalus aonidum": { name: "Florida red scale", role: "pest", note: "" },
  "parlatoria zizyphus lucus": { name: "Black parlatoria scale", role: "pest", note: "" },
  "nipaecoccus vastalor": { name: "Spherical mealybug", role: "pest", note: "" },
  "aleurocanthus spiniferus": { name: "Orange spiny whitefly", role: "pest", note: "" },
  "tetradacus c bactrocera minax": { name: "Chinese citrus fly", role: "pest", note: "" },
  "bactrocera tsuneonis": { name: "Japanese orange fly", role: "pest", note: "" },
  adristyrannus: { name: "Fruit-piercing moth", role: "pest", note: "" },
  "toxoptera citricidus": { name: "Brown citrus aphid", role: "pest", note: "" },
  "toxoptera aurantii": { name: "Black citrus aphid", role: "pest", note: "" },
  "aphis citricola vander goot": { name: "Spirea aphid", role: "pest", note: "" },
  "lawana imitata melichar": { name: "White moth bug", role: "pest", note: "" },
  "chlumetia transversa": { name: "Mango shoot borer", role: "pest", note: "" },
  "sternochetus frigidus": { name: "Mango pulp weevil", role: "pest", note: "" },
  "sericaorient alismots chulsky": { name: "Oriental brown chafer", role: "pest", note: "" },
  "bird cherry-oataphid": { name: "Bird cherry-oat aphid", role: "pest", note: "" },
  "rice stemfly": { name: "Rice stem fly", role: "pest", note: "" },
  "phyllocoptes oleiverus ashmead": { name: "Citrus rust mite", role: "pest", note: "" },
  "rhytidodera bowrinii white": { name: "Mango stem borer beetle", role: "pest", note: "" },
  "dasineura sp": { name: "Gall midge", role: "pest", note: "" },
  "deporaus marginatus pascoe": { name: "Mango leaf-cutting weevil", role: "pest", note: "" },
  "salurnis marginella guerr": { name: "Green planthopper", role: "pest", note: "" },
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
      name: label.trim().replace(/^./, (c) => c.toUpperCase()),
      role: "pest",
      note: "",
    }
  );
}

/** Model scores below this are shown as "not sure" and never raise an alert. */
export const SURE_SCORE = 0.5;
