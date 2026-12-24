"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { useAuth } from "@/contexts/AuthContext";

/** Opens the app without an account. A signed-in visitor keeps their own account. */
export default function GuestButton({ to, className }: { to: string; className: string }) {
  const router = useRouter();
  const { isAuthenticated, setToken } = useAuth();
  const [loading, setLoading] = useState(false);

  const enter = async () => {
    if (!isAuthenticated) {
      setLoading(true);
      try {
        const res = await fetch("/api/auth/guest", { method: "POST" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setToken(data.token);
      } catch (err) {
        toast.error((err as Error).message || "Could not open the app. Please try again.");
        setLoading(false);
        return;
      }
    }
    router.push(to);
  };

  return (
    <button type="button" onClick={enter} disabled={loading} className={className}>
      {loading ? "Opening…" : "Try it without an account"}
    </button>
  );
}
