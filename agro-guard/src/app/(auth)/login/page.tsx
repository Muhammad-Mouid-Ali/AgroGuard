"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import GuestButton from "@/components/auth/GuestButton";
import Spinner from "@/components/common/spinner";
import { useAuth } from "@/contexts/AuthContext";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setToken, ready, isAuthenticated } = useAuth();

  const [isClient, setIsClient] = useState(false);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [bubbles, setBubbles] = useState<
    Array<{
      id: number;
      emoji: string;
      left: number;
      delay: number;
      duration: number;
      type: "crop" | "insect";
    }>
  >([]);

  useEffect(() => {
    if (ready && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [ready, isAuthenticated, router]);

  useEffect(() => {
    setIsClient(true);

    const cropEmojis = ["🌾", "🌽", "🥕", "🍅", "🥬", "🫑", "🥦", "🌻"];
    const insectEmojis = ["🐛", "🦗", "🐜", "🪲", "🦟"];

    const generatedBubbles = Array.from({ length: 20 }, (_, i) => {
      const isInsect = Math.random() > 0.7;
      return {
        id: i,
        emoji: isInsect
          ? insectEmojis[Math.floor(Math.random() * insectEmojis.length)]
          : cropEmojis[Math.floor(Math.random() * cropEmojis.length)],
        left: Math.random() * 100,
        delay: Math.random() * 5,
        duration: 8 + Math.random() * 4,
        type: isInsect ? ("insect" as const) : ("crop" as const),
      };
    });

    setBubbles(generatedBubbles);
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
  e.preventDefault();
  setLoading(true);

  try {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    // If response is NOT JSON (500 error), handle safely
    let data;
    try {
      data = await res.json();
    } catch {
      data = null;
    }

    // Handle HTTP 500 or unexpected response
    if (!res.ok) {
       setLoading(false);
      toast.error(data?.error || "Server Error, please try again");
      console.log("❌ SERVER ERROR:", data);
      return;
    }

    // Successful login
    if (data.success) {
      toast.success("Login successful!");

      setToken(data.token);
      const from = searchParams.get("from");
      const dest =
        from && from.startsWith("/") && !from.startsWith("//")
          ? from
          : "/dashboard";
      router.push(dest);
    } else {
      toast.error(data.error || "Login failed");
      console.log("❌ LOGIN FAILED:", data);
    }

  } catch (err) {
    console.log("🔥 NETWORK ERROR:", err);
    toast.error("Something went wrong. Check your internet or server.");
  }

  setLoading(false);
};


  return (
    <div className="min-h-screen bg-gradient-to-br from-quaternary via-tertiary to-quaternary relative overflow-hidden flex items-center justify-center">
      {/* Floating Bubbles */}
      {isClient &&
        bubbles.map((bubble) => (
          <div
            key={bubble.id}
            className="absolute -bottom-60 rounded-full flex items-center justify-center text-3xl animate-float"
            style={{
              left: `${bubble.left}%`,
              animationDelay: `${bubble.delay}s`,
              animationDuration: `${bubble.duration}s`,
              width: "60px",
              height: "60px",
              background:
                bubble.type === "crop"
                  ? "linear-gradient(135deg, rgba(219, 231, 201, 0.3) 0%, rgba(219, 231, 201, 0.6) 100%)"
                  : "linear-gradient(135deg, rgba(255, 0, 0, 0.3) 0%, rgba(255, 255, 255, 0.6) 100%)",
              backdropFilter: "blur(5px)",
              boxShadow:
                bubble.type === "crop"
                  ? "0 4px 15px rgba(219, 231, 201, 0.3)"
                  : "0 4px 15px rgba(255, 0, 0, 0.2)",
            }}
          >
            {bubble.emoji}
          </div>
        ))}

      {/* Login Card */}
      <div className="relative z-10 bg-white/90 backdrop-blur-md rounded-3xl shadow-2xl p-8 w-full max-w-md mx-4 border-2 border-tertiary/30">
        {/* Logo */}
        <div className="flex flex-col items-center mb-6">
          <div className="w-14 h-14 bg-gradient-to-br from-tertiary to-primary rounded-2xl flex items-center justify-center shadow-lg mb-3">
            <span className="text-quaternary text-3xl font-bold">✦</span>
          </div>
          <h1 className="text-2xl font-bold text-primary mb-1">Welcome Back</h1>
          <p className="text-secondary/80 text-center text-sm">
            Protecting crops, empowering farmers with intelligent solutions
          </p>
        </div>

        {/* Login Form */}
        <form className="space-y-4" onSubmit={handleLogin}>
          <div>
            <label className="block text-primary font-semibold mb-1 text-sm">
              Email Address
            </label>
            <input
              type="email"
              placeholder="your.email@example.com"
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border-2 border-tertiary/30 focus:border-tertiary outline-none bg-white text-primary"
            />
          </div>

          <div>
            <label className="block text-primary font-semibold mb-1 text-sm">
              Password
            </label>
            <input
              type="password"
              placeholder="••••••••"
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border-2 border-tertiary/30 focus:border-tertiary outline-none bg-white text-primary"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-tertiary to-primary text-quaternary font-bold text-base hover:shadow-lg hover:shadow-tertiary/30 hover:scale-105 transition-all"
          >
          {loading ? <Spinner /> : "Sign In"}

          </button>
        </form>

        <GuestButton
          to="/dashboard"
          className="mt-3 w-full py-2.5 rounded-xl border-2 border-tertiary/40 text-primary font-semibold text-base hover:bg-quaternary/60 transition-colors"
        />

        {/* Sign Up Link */}
        <p className="text-center text-secondary text-sm mt-4">
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="text-tertiary hover:text-primary font-semibold transition-colors"
          >
            Sign Up
          </Link>
        </p>

        <div className="mt-6 pt-4 border-t border-tertiary/20 text-center">
          <p className="text-primary font-semibold text-base mb-1">
            🌱 Safeguarding Your Harvest
          </p>
          <p className="text-secondary/70 text-xs">
            Smart monitoring, instant alerts, healthier farms.
          </p>
        </div>
      </div>

      <style jsx>{`
        @keyframes float {
          0% {
            transform: translateY(0) rotate(0deg);
            opacity: 0;
          }
          10% {
            opacity: 1;
          }
          90% {
            opacity: 1;
          }
          100% {
            transform: translateY(-100vh) rotate(360deg);
            opacity: 0;
          }
        }
        .animate-float {
          animation: float linear infinite;
        }
      `}</style>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-quaternary">
          <Spinner />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
