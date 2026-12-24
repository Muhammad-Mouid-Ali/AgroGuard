"use client";

import Link from "next/link";
import { Leaf } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

export default function Footer() {
  const { ready, isAuthenticated } = useAuth();
  return (
    <footer className="w-full bg-primary rounded-t-[80px] pt-20 pb-12 border-t border-secondary/30">
      <div className="max-w-7xl mx-auto px-6 md:px-10">
        {/* GRID SECTION */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-14 md:gap-20 mb-16">
          {/* LOGO */}
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-tertiary to-secondary flex items-center justify-center shadow-lg">
                <Leaf className="text-quaternary" size={28} />
              </div>
              <span className="text-3xl font-extrabold bg-gradient-to-r from-tertiary via-secondary to-quaternary bg-clip-text text-transparent">
                AgroGuard
              </span>
            </div>

            <p className="text-tertiary text-sm leading-relaxed max-w-xs">
              Pest detection and sourced treatment advice for crops.
            </p>
          </div>

          {/* LINKS */}
          <div>
            <h3 className="text-quaternary font-semibold text-xl mb-7">
              Navigation
            </h3>
            <ul className="space-y-4">
              <li>
                <Link
                  href="/#services"
                  className="text-tertiary hover:text-quaternary transition-all"
                >
                  Services
                </Link>
              </li>
              <li>
                <Link
                  href="/#process"
                  className="text-tertiary hover:text-quaternary transition-all"
                >
                  Process
                </Link>
              </li>
              {ready && isAuthenticated ? (
                <li>
                  <Link
                    href="/dashboard"
                    className="text-tertiary hover:text-quaternary transition-all"
                  >
                    Dashboard
                  </Link>
                </li>
              ) : (
                <li>
                  <Link
                    href="/login"
                    className="text-tertiary hover:text-quaternary transition-all"
                  >
                    Login
                  </Link>
                </li>
              )}
            </ul>
          </div>

          {/* CREDITS */}
          <div>
            <h3 className="text-quaternary font-semibold text-xl mb-7">
              Credits
            </h3>
            <p className="text-tertiary text-base">
              A final year project. See the README for the team and data sources.
            </p>
          </div>
        </div>

        {/* BOTTOM BAR */}
        <div className="flex flex-col md:flex-row items-center justify-between pt-8 border-t border-secondary/30 gap-5">
          <p className="text-tertiary text-sm">
            AgroGuard, 2026
          </p>

          <Link
            href={ready && isAuthenticated ? "/dashboard" : "/login"}
            className="px-8 py-3 rounded-full font-semibold bg-gradient-to-r from-tertiary to-secondary text-quaternary shadow-lg hover:shadow-xl hover:scale-105 transition-all"
          >
            {ready && isAuthenticated ? "Open dashboard →" : "Get started →"}
          </Link>
        </div>
      </div>
    </footer>
  );
}
