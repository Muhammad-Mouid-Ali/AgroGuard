"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Menu,
  X,
  Leaf,
  LogIn,
  Phone,
  Users,
  Video,
  Waypoints,
  LayoutDashboard,
  LogOut,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";

const publicNavLinks = [
  { label: "Services", href: "/#services", icon: Waypoints },
  { label: "Process", href: "/#process", icon: Leaf },
  { label: "Team", href: "/team", icon: Users },
  { label: "Contact", href: "/contact", icon: Phone },
];

export default function Header() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { ready, isAuthenticated, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 30);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const handleLogout = () => {
    logout();
    router.push("/");
    setMobileOpen(false);
  };

  return (
    <header
      className={`fixed top-0 left-0 w-full z-50 transition-[background,box-shadow,border-color] duration-300 ${
        isScrolled
          ? "backdrop-blur-2xl bg-white/92 shadow-lg shadow-primary/5 border-b border-tertiary/25"
          : "backdrop-blur-xl bg-white/40 border-b border-transparent"
      }`}
    >
      <nav className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 py-3 md:py-4">
        <Link
          href="/"
          className="flex items-center gap-3 group shrink-0 min-w-0"
        >
          <motion.div
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.98 }}
            className="w-10 h-10 md:w-11 md:h-11 rounded-2xl flex items-center justify-center shadow-md bg-gradient-to-br from-primary/35 to-secondary/85 ring-1 ring-tertiary/30"
          >
            <Leaf className="text-quaternary" size={22} />
          </motion.div>
          <span className="text-lg sm:text-xl md:text-2xl font-extrabold tracking-tight bg-gradient-to-r from-primary via-secondary to-tertiary bg-clip-text text-transparent truncate">
            AgroGuard
          </span>
        </Link>

        <div className="hidden lg:flex items-center gap-1 xl:gap-2">
          {publicNavLinks.map(({ label, href, icon: Icon }) => (
            <Link
              key={label}
              href={href}
              className="flex items-center gap-2 px-3 py-2 rounded-xl font-medium text-primary/90 text-sm hover:text-secondary hover:bg-quaternary/50 transition-colors duration-200"
            >
              <Icon size={17} className="opacity-80" />
              {label}
            </Link>
          ))}
          {ready && isAuthenticated && (
            <Link
              href="/video-monitoring"
              className="flex items-center gap-2 px-3 py-2 rounded-xl font-medium text-primary/90 text-sm hover:text-secondary hover:bg-quaternary/50 transition-colors duration-200"
            >
              <Video size={17} className="opacity-80" />
              Monitoring
            </Link>
          )}
        </div>

        <div className="hidden md:flex items-center gap-2 shrink-0">
          {!ready ? (
            <div className="h-10 w-24 rounded-full bg-quaternary/40 animate-pulse" />
          ) : isAuthenticated ? (
            <>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full font-semibold text-sm text-white bg-gradient-to-r from-primary to-secondary shadow-md hover:shadow-lg hover:brightness-105 transition-all duration-200"
              >
                <LayoutDashboard size={18} />
                Dashboard
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full font-semibold text-sm border-2 border-tertiary/50 text-primary hover:bg-quaternary/60 transition-all duration-200"
              >
                <LogOut size={18} />
                Log out
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full font-semibold text-sm text-white bg-gradient-to-br from-tertiary to-primary shadow-md hover:shadow-lg hover:scale-[1.02] transition-all duration-200"
            >
              <LogIn size={18} />
              Login
            </Link>
          )}
          <Link
            href="/chat"
            className="inline-flex px-4 py-2.5 rounded-full text-white text-sm font-semibold bg-gradient-to-br from-green-600 to-green-800 shadow-md hover:shadow-xl hover:scale-[1.03] transition-all duration-200"
          >
            Ask Agro-Guard AI
          </Link>
        </div>

        <button
          type="button"
          className="lg:hidden p-2 rounded-xl text-primary hover:bg-quaternary/50 transition-colors"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          onClick={() => setMobileOpen(!mobileOpen)}
        >
          {mobileOpen ? <X size={26} /> : <Menu size={26} />}
        </button>
      </nav>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="lg:hidden overflow-hidden border-t border-tertiary/20 bg-white/95 backdrop-blur-xl shadow-inner"
          >
            <div className="flex flex-col gap-1 px-4 py-5 max-h-[min(70vh,520px)] overflow-y-auto">
              {publicNavLinks.map(({ label, href, icon: Icon }) => (
                <Link
                  key={label}
                  href={href}
                  className="flex items-center gap-3 px-3 py-3 rounded-xl text-lg font-medium text-primary hover:bg-quaternary/50 transition-colors"
                >
                  <Icon size={22} />
                  {label}
                </Link>
              ))}
              {ready && isAuthenticated && (
                <Link
                  href="/video-monitoring"
                  className="flex items-center gap-3 px-3 py-3 rounded-xl text-lg font-medium text-primary hover:bg-quaternary/50 transition-colors"
                >
                  <Video size={22} />
                  Monitoring
                </Link>
              )}
              <div className="flex flex-col gap-2 pt-4 mt-2 border-t border-tertiary/20">
                {!ready ? null : isAuthenticated ? (
                  <>
                    <Link
                      href="/dashboard"
                      className="flex items-center justify-center gap-2 w-full py-3 rounded-xl font-semibold text-quaternary bg-gradient-to-r from-primary to-secondary shadow-md"
                    >
                      <LayoutDashboard size={22} />
                      Dashboard
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex items-center justify-center gap-2 w-full py-3 rounded-xl font-semibold border-2 border-tertiary/40 text-primary"
                    >
                      <LogOut size={22} />
                      Log out
                    </button>
                  </>
                ) : (
                  <Link
                    href="/login"
                    className="flex items-center justify-center gap-2 w-full py-3 rounded-xl font-semibold text-quaternary bg-gradient-to-br from-tertiary to-primary shadow-md"
                  >
                    <LogIn size={22} />
                    Login
                  </Link>
                )}
                <Link
                  href="/chat"
                  className="flex items-center justify-center w-full py-3 rounded-xl font-semibold text-white bg-gradient-to-br from-green-600 to-green-800 shadow-md"
                >
                  Ask Agro-Guard AI
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
