import type { Metadata } from "next";
import { Suspense } from "react";
import DetectApp from "@/components/detect/DetectApp";
import Page from "@/components/site/Page";

export const metadata: Metadata = {
  title: "Check a photo",
  description: "Look for 102 kinds of crop pest in a photo, a video or a live camera view.",
};

export default function DetectPage() {
  return (
    <Page
      title="Check a photo"
      intro="The model looks for 102 kinds of crop pest. It runs in your browser, so your pictures are not uploaded."
    >
      <Suspense>
        <DetectApp />
      </Suspense>
    </Page>
  );
}
