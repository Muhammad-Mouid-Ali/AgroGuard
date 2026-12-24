"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BookOpen, ClipboardList, Leaf, Menu, MessageCircle, ScanSearch, X } from "lucide-react";
import Logo from "@/components/site/Logo";
import { useAuth } from "@/contexts/AuthContext";
import { DISEASE_CHECK_ENABLED } from "@/lib/features";

const LINKS = [
  { href: "/detect", label: "Check a photo", icon: ScanSearch },
  ...(DISEASE_CHECK_ENABLED ? [{ href: "/crop-disease", label: "Leaf disease", icon: Leaf }] : []),
  { href: "/chat", label: "Ask a question", icon: MessageCircle },
  { href: "/records", label: "Field records", icon: ClipboardList },
  { href: "/library", label: "Library", icon: BookOpen },
];

export default function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const current = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="no-print sticky top-0 z-40 bg-forest text-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Link
          href="/"
          onClick={() => setOpen(false)}
          className="flex items-center gap-2.5 font-display text-xl font-bold"
        >
          <Logo />
          AgroGuard
        </Link>

        <nav aria-label="Main" className="hidden h-full flex-1 items-stretch gap-1 lg:flex">
          {LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={current(href) ? "page" : undefined}
              className="flex items-center border-b-3 border-transparent px-3 pt-0.5 font-medium text-white/85 transition-colors hover:text-white aria-[current=page]:border-mustard aria-[current=page]:text-white"
            >
              {label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto hidden items-center gap-2 lg:flex">
          <Account />
        </div>

        <button
          type="button"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen(!open)}
          className="ml-auto grid size-11 place-items-center rounded-lg hover:bg-white/10 lg:hidden"
        >
          {open ? <X size={26} /> : <Menu size={26} />}
        </button>
      </div>

      {open && (
        <div
          id="mobile-menu"
          className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-white/15 bg-forest px-4 pt-2 pb-6 shadow-xl lg:hidden"
        >
          <nav aria-label="Main" className="flex flex-col" onClick={() => setOpen(false)}>
            {LINKS.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={current(href) ? "page" : undefined}
                className="flex min-h-13 items-center gap-3 rounded-lg px-3 text-lg font-medium aria-[current=page]:bg-white/10"
              >
                <Icon size={22} className="text-mustard" aria-hidden />
                {label}
              </Link>
            ))}
          </nav>
          <div
            className="mt-3 flex flex-col gap-2 border-t border-white/15 pt-4"
            onClick={() => setOpen(false)}
          >
            <Account />
          </div>
        </div>
      )}
    </header>
  );
}

function Account() {
  const { user, ready, logout } = useAuth();
  const quiet =
    "inline-flex min-h-11 items-center justify-center rounded-lg px-4 font-semibold text-white hover:bg-white/10";
  if (!ready) return <span className="h-11" />;
  if (user && !user.guest) {
    return (
      <>
        <span className="max-w-40 truncate px-2 text-white/85" title={user.email}>
          {user.name}
        </span>
        <button type="button" onClick={() => void logout()} className={quiet}>
          Sign out
        </button>
      </>
    );
  }
  return (
    <>
      <Link href="/login" className={quiet}>
        Sign in
      </Link>
      <Link
        href="/signup"
        className="inline-flex min-h-11 items-center justify-center rounded-lg border border-white/40 px-4 font-semibold hover:bg-white/10"
      >
        {user ? "Keep my records" : "Create account"}
      </Link>
    </>
  );
}
