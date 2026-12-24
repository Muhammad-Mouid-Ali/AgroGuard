"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useAuth, type SessionUser } from "@/contexts/AuthContext";
import { api } from "@/lib/api";

/** Only paths on this site, so a link cannot send people elsewhere after they sign in. */
const safePath = (path: string | null) =>
  path && /^\/(?![/\\])/.test(path) ? path : "/records";

export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const from = useSearchParams().get("from");
  const { user, setUser } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const signup = mode === "signup";
  const other = `${signup ? "/login" : "/signup"}${from ? `?from=${encodeURIComponent(from)}` : ""}`;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = await api<{ user: SessionUser }>(`/api/auth/${mode}`, {
        body: signup ? { name, email, password } : { email, password },
      });
      setUser(data.user);
      router.push(safePath(from));
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <main id="main" className="mx-auto w-full max-w-md flex-1 px-4 py-10 sm:py-16">
      <h1 className="text-3xl font-bold tracking-tight">{signup ? "Create your account" : "Sign in"}</h1>
      <p className="mt-2 text-moss">
        {signup
          ? user?.guest
            ? "Your guest records and chats move to the new account."
            : "Keep your field records and chats on any device."
          : "Open your field records and chats."}
      </p>

      <form onSubmit={submit} className="card mt-6 space-y-5 p-6">
        {signup && (
          <div>
            <label htmlFor="name" className="label">
              Name
            </label>
            <input
              id="name"
              required
              maxLength={100}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="field"
            />
          </div>
        )}
        <div>
          <label htmlFor="email" className="label">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="field"
          />
        </div>
        <div>
          <label htmlFor="password" className="label">
            Password
          </label>
          <div className="relative">
            <input
              id="password"
              type={shown ? "text" : "password"}
              required
              minLength={signup ? 8 : undefined}
              autoComplete={signup ? "new-password" : "current-password"}
              aria-describedby={signup ? "password-hint" : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field pr-12"
            />
            <button
              type="button"
              onClick={() => setShown(!shown)}
              aria-label={shown ? "Hide password" : "Show password"}
              className="absolute inset-y-0 right-0 grid w-11 place-items-center text-moss hover:text-ink"
            >
              {shown ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>
          {signup && (
            <p id="password-hint" className="mt-1.5 text-sm text-moss">
              At least 8 characters.
            </p>
          )}
        </div>
        {error && (
          <p role="alert" className="rounded-lg bg-pest-soft px-4 py-3 text-pest">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? "One moment…" : signup ? "Create account" : "Sign in"}
        </button>
      </form>

      <p className="mt-5">
        {signup ? "Already have an account?" : "New here?"}{" "}
        <Link href={other} className="link">
          {signup ? "Sign in" : "Create an account"}
        </Link>
        . You can also{" "}
        <Link href="/detect" className="link">
          use AgroGuard without one
        </Link>
        .
      </p>
    </main>
  );
}
