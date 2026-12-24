import Link from "next/link";
import Page from "@/components/site/Page";

export default function NotFound() {
  return (
    <Page title="This page does not exist" intro="The address may have changed, or the link may be wrong.">
      <Link href="/" className="btn-primary">
        Go to the home page
      </Link>
    </Page>
  );
}
