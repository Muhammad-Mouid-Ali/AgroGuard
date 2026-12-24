"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import Spinner from "@/components/common/spinner";

export default function SignUpPage() {
  const router = useRouter();
  const [isClient, setIsClient] = useState(false);
  const [loading, setLoading] = useState(false);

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

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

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

  // ===================== FORM SUBMIT =====================
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }
    setLoading(true);

    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          password: form.password,
        }),
      });

      // Safe JSON parsing
      let data;
      try {
        data = await res.json();
      } catch {
        data = null;
      }

      if (!res.ok) {
        toast.error(data?.error || "Server error. Try again later.");
        setLoading(false);
        return;
      }

      if (data.success) {
        toast.success("Account created. Please sign in.");
        router.push("/login");
      } else {
        toast.error(data.error || "Signup failed");
        console.log("❌ SIGNUP FAILED:", data);
      }
    } catch (err) {
      console.log("🔥 NETWORK ERROR:", err);
      toast.error("Network error. Please try again.");
    }

    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-quaternary via-tertiary to-quaternary relative overflow-hidden flex items-center justify-center py-8">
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

      {/* Card */}
      <div className="relative z-10 bg-white/90 backdrop-blur-md rounded-3xl shadow-2xl p-8 w-full max-w-md mx-4 border-2 border-tertiary/30">
        {/* Header */}
        <div className="flex flex-col items-center mb-6">
          <div className="w-14 h-14 bg-gradient-to-br from-tertiary to-primary rounded-2xl flex items-center justify-center shadow-lg mb-3">
            <span className="text-quaternary text-3xl font-bold">✦</span>
          </div>
          <h1 className="text-2xl font-bold text-primary mb-1">
            Join AgroGuard
          </h1>
          <p className="text-secondary/80 text-center text-sm">
            Start guarding your crops with AI-powered protection today
          </p>
        </div>

        {/* ===================== FORM ===================== */}
        <form className="space-y-4" onSubmit={handleSubmit}>
          {/* Name */}
          <input
            type="text"
            placeholder="Full Name"
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full px-4 py-2.5 rounded-xl border-2 border-tertiary/30 focus:border-tertiary outline-none"
          />

          {/* Email */}
          <input
            type="email"
            placeholder="Email Address"
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full px-4 py-2.5 rounded-xl border-2 border-tertiary/30 focus:border-tertiary outline-none"
          />

          {/* Password */}
          <input
            type="password"
            placeholder="Password"
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="w-full px-4 py-2.5 rounded-xl border-2 border-tertiary/30 focus:border-tertiary outline-none"
          />

          {/* Confirm Password */}
          <input
            type="password"
            placeholder="Confirm Password"
            onChange={(e) =>
              setForm({ ...form, confirmPassword: e.target.value })
            }
            className="w-full px-4 py-2.5 rounded-xl border-2 border-tertiary/30 focus:border-tertiary outline-none"
          />

          {/* Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-tertiary to-primary text-white font-bold disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
          >
            {loading ? <Spinner /> : "Create Account"}
          </button>
        </form>
        {/* END FORM */}

        {/* Login Link */}
        <p className="text-center text-secondary text-sm mt-4">
          Already have an account?{" "}
          <Link href="/login" className="text-tertiary font-semibold">
            Sign In
          </Link>
        </p>

        {/* Footer */}
        <div className="mt-6 pt-4 border-t border-tertiary/20 text-center">
          <p className="text-primary font-semibold text-base mb-1">
            🛡️ Guardian of Your Fields
          </p>
          <p className="text-secondary/70 text-xs">
            Smart technology, real-time alerts, and crop safety.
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
