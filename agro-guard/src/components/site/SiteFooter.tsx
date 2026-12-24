import Link from "next/link";
import Logo from "@/components/site/Logo";
import { REPO_URL, TEAM_REPO_URL } from "@/lib/site";

export default function SiteFooter() {
  return (
    <footer className="no-print mt-auto bg-forest text-white/80">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[2fr_1fr_1fr]">
        <div className="max-w-md space-y-3">
          <p className="flex items-center gap-2.5 font-display text-xl font-bold text-white">
            <Logo />
            AgroGuard
          </p>
          <p>
            AgroGuard is a student project, not an official advisory service. Confirm a pest by eye
            and read the product label before you spray.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-col items-start gap-1">
          <FooterLink href="/detect">Check a photo</FooterLink>
          <FooterLink href="/chat">Ask a question</FooterLink>
          <FooterLink href="/records">Field records</FooterLink>
          <FooterLink href="/library">Library</FooterLink>
        </nav>
        <div className="flex flex-col items-start gap-1">
          <FooterLink href={REPO_URL}>Source code</FooterLink>
          <FooterLink href={TEAM_REPO_URL}>Original team project</FooterLink>
          <FooterLink href="https://www.plantwise.org">Factsheets by Plantwise</FooterLink>
        </div>
      </div>
    </footer>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="py-1.5 underline-offset-4 hover:text-white hover:underline">
      {children}
    </Link>
  );
}
