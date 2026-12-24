import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DiseaseCheck from "@/components/DiseaseCheck";
import Page from "@/components/site/Page";
import { DISEASE_CHECK_ENABLED } from "@/lib/features";

export const metadata: Metadata = { title: "Leaf disease" };

export default function CropDiseasePage() {
  if (!DISEASE_CHECK_ENABLED) notFound();
  return (
    <Page
      title="Leaf disease"
      intro="Suggests likely crops and diseases from a photo of a leaf. The photo is sent to Kindwise crop.health, an outside service."
    >
      <DiseaseCheck />
    </Page>
  );
}
