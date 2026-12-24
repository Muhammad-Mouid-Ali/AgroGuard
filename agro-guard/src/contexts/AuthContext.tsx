"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";

export type SessionUser = { name: string; email: string; guest: boolean };

type AuthContextValue = {
  user: SessionUser | null;
  /** False until the server has said who is signed in. */
  ready: boolean;
  setUser: (user: SessionUser | null) => void;
  /** Opens a guest session when nobody is signed in, so saving and asking need no sign-up. */
  ensureSession: () => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);
  const userRef = useRef<SessionUser | null>(null);
  const loaded = useRef<Promise<void> | null>(null);
  const opening = useRef<Promise<void> | null>(null);

  const setUser = useCallback((next: SessionUser | null) => {
    userRef.current = next;
    setUserState(next);
  }, []);

  const load = useCallback(() => {
    loaded.current ??= api<{ user: SessionUser | null }>("/api/auth/me")
      .then((data) => setUser(data.user))
      .catch((err) => console.error("[session]", err))
      .finally(() => setReady(true));
    return loaded.current;
  }, [setUser]);

  useEffect(() => {
    void load();
    // Earlier versions kept the session where scripts could read it.
    localStorage.removeItem("token");
  }, [load]);

  const ensureSession = useCallback(async () => {
    await load();
    if (userRef.current) return;
    opening.current ??= api<{ user: SessionUser }>("/api/auth/guest", { method: "POST" })
      .then((data) => setUser(data.user))
      .finally(() => {
        opening.current = null;
      });
    await opening.current;
  }, [load, setUser]);

  const logout = useCallback(async () => {
    await api("/api/auth/logout", { method: "POST" });
    // A full page load, on purpose: it also clears chats and results held in memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }, []);

  const value = useMemo(
    () => ({ user, ready, setUser, ensureSession, logout }),
    [user, ready, setUser, ensureSession, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
