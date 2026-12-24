import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree, Noto_Nastaliq_Urdu } from "next/font/google";
import { Toaster } from "react-hot-toast";
import SiteHeader from "@/components/site/SiteHeader";
import { AuthProvider } from "@/contexts/AuthContext";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"] });
const urdu = Noto_Nastaliq_Urdu({
  variable: "--font-urdu",
  subsets: ["arabic"],
  // Fetched only by pages that show Urdu text.
  preload: false,
});

const description =
  "Check a photo for crop pests, read what to do about them from cited factsheets, and record what worked.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "AgroGuard: find out what is eating your crop", template: "%s | AgroGuard" },
  description,
  openGraph: { siteName: "AgroGuard", type: "website", description },
};

export const viewport: Viewport = { themeColor: "#1c3a22" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${figtree.variable} ${bricolage.variable} ${urdu.variable}`}>
      <body className="flex min-h-dvh flex-col font-sans antialiased">
        <a
          href="#main"
          className="sr-only z-50 rounded-lg bg-mustard px-4 py-2 font-semibold focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          Skip to content
        </a>
        <AuthProvider>
          <SiteHeader />
          {children}
          <Toaster position="bottom-center" toastOptions={{ duration: 4000 }} />
        </AuthProvider>
      </body>
    </html>
  );
}
