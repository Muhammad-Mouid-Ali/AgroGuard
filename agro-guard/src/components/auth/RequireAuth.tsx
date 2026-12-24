"use client";

import { useAuth } from "@/contexts/AuthContext";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, Suspense } from "react";
import Spinner from "@/components/common/spinner";

function RequireAuthInner({
  children,
}: {
  children: React.ReactNode;
}) {
  const { ready, isAuthenticated } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!ready) return;
    if (!isAuthenticated) {
      const qs = searchParams.toString();
      const from = qs ? `${pathname}?${qs}` : pathname;
      router.replace(`/login?from=${encodeURIComponent(from)}`);
    }
  }, [ready, isAuthenticated, router, pathname, searchParams]);

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-quaternary">
        <Spinner />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-quaternary text-secondary text-sm">
        Redirecting to sign in…
      </div>
    );
  }

  return <>{children}</>;
}

/**
 * Client guard for routes that need a stored JWT (same convention as the rest of the app).
 */
export default function RequireAuth({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-quaternary">
          <Spinner />
        </div>
      }
    >
      <RequireAuthInner>{children}</RequireAuthInner>
    </Suspense>
  );
}
