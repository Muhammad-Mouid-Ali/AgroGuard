"use client";

import { useEffect } from "react";
import Page from "@/components/site/Page";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <Page title="Something went wrong" intro="This page ran into a problem. Your saved records are not affected.">
      <button type="button" onClick={reset} className="btn-primary">
        Try again
      </button>
    </Page>
  );
}
