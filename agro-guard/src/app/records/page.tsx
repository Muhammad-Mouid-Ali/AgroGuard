import type { Metadata } from "next";
import RecordsApp from "@/components/records/RecordsApp";
import Page from "@/components/site/Page";

export const metadata: Metadata = {
  title: "Field records",
  description: "Keep track of the pests you found, what you tried and whether it worked.",
};

export default function RecordsPage() {
  return (
    <Page
      title="Field records"
      intro="Write down what you found and what you tried. After a week or two, note whether it helped."
    >
      <RecordsApp />
    </Page>
  );
}
