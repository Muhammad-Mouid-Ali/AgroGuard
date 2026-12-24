"use client";

import { useEffect, useRef, useState } from "react";
import { SERVER_BASE } from "@/lib/api-config";
import TreatmentModal from "@/components/DashBoard/TreatmentModal";

// Toast Component
function Toast({ message }: { message: string }) {
  return (
    <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[9999] animate-slide-in bg-red-600 text-white px-4 py-3 rounded-xl shadow-xl font-semibold">
      {message}
    </div>
  );
}

type LatestPestResponse = {
  pest: string | null;
  confidence?: number;
  frame?: number;
  timestamp?: string;
};

declare global {
  interface Window {
    __agroPestResetDone?: boolean;
  }
}

export default function PestAdvisory() {
  const [isVisible, setIsVisible] = useState(false);
  const [alertData, setAlertData] = useState<{
    pest: string;
    confidence: number;
    time?: string;
  } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [lastConfidence, setLastConfidence] = useState<number>(0);
  const [lastPest, setLastPest] = useState<string>("");
  const [lastFrame, setLastFrame] = useState<number>(0); // 👈 track last frame for new-video detection
  const [treatmentOpen, setTreatmentOpen] = useState(false);

  const ref = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.__agroPestResetDone) return;
    window.__agroPestResetDone = true;
    fetch(`${SERVER_BASE}/reset-pest`).catch(() => {});
  }, []);

  const saveHighestPestToDb = async (
    pest: string,
    confidence: number,
    time?: string
  ) => {
    const token = localStorage.getItem("token");

    if (!token) {
      console.error("User not logged in!");
      return;
    }

    try {
      const res = await fetch("/api/PestDetection", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          pest,
          confidence,
          time,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        console.error("Failed to save advisory:", data);
        return;
      }

      console.log("🔥 Pest advisory saved:", data);
      setToastMessage("💾 Saved to database!");
    } catch (err) {
      console.error("Error saving pest advisory:", err);
    }
  };

  // Fade-in animation
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.2 }
    );

    const el = ref.current;
    if (el) observer.observe(el);
    return () => {
      if (el) observer.unobserve(el);
    };
  }, []);

  // Ask notification permission
  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission !== "granted") {
        Notification.requestPermission();
      }
    }
  }, []);

  useEffect(() => {
    const onClear = () => {
      setAlertData(null);
      setLastPest("");
      setLastConfidence(0);
      setLastFrame(0);
      setToastMessage(null);
    };
    window.addEventListener("agro-dashboard-clear-detections", onClear);
    return () =>
      window.removeEventListener("agro-dashboard-clear-detections", onClear);
  }, []);

  // -------------------------------
  // 📡 POLLING LOGIC (every 1.5s)
  // -------------------------------
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`${SERVER_BASE}/latest-pest`);
        const data: LatestPestResponse = await res.json();

        if (!data || !data.pest) return;

        const incomingPest = data.pest;
        const incomingConfidence = Number(data.confidence || 0);
        const frame = Number(data.frame || 0);
        const percent = Math.round(incomingConfidence * 100);

        // 🔁 Detect NEW video session:
        // If frame index goes back (e.g., from 120 → 5), new video started.
        if (frame && frame < lastFrame) {
          // reset local state for new video
          setLastPest("");
          setLastConfidence(0);
          setLastFrame(0);
        }

        let shouldUpdate = false;
        let toast = "";
        let notifTitle = "";
        let notifBody = "";

        // ---------------------------------------------------
        // 🟢 CASE 1 — First detection OR NEW pest detected
        // ---------------------------------------------------
        if (incomingPest !== lastPest) {
          shouldUpdate = true;
          toast = `🆕 New Detection: ${incomingPest} (${percent}%)`;
          notifTitle = "🆕 New Pest Detected";
          notifBody = `${incomingPest} detected (${percent}%)`;
        }
        // ---------------------------------------------------
        // 🟢 CASE 2 — Same pest but higher confidence
        // ---------------------------------------------------
        else if (incomingConfidence > lastConfidence) {
          shouldUpdate = true;
          toast = `🚨 ${incomingPest} confidence increased to ${percent}%`;
          notifTitle = "🚨 Pest Confidence Rising";
          notifBody = `${incomingPest} increased to ${percent}%`;
        }

        if (!shouldUpdate) return;

        // Update advisory card
        setAlertData({
          pest: incomingPest,
          confidence: percent,
          time: data.timestamp,
        });
        console.log("Saving to db:", incomingPest, percent, data.timestamp);

        setLastPest(incomingPest);
        setLastConfidence(incomingConfidence);
        setLastFrame(frame);

        // Play alert sound
        if (audioRef.current) {
          audioRef.current.currentTime = 0;
          audioRef.current.play().catch(() => {});
        }

        // Toast
        setToastMessage(toast);
        setTimeout(() => setToastMessage(null), 3500);

        // Web notification
        if (typeof window !== "undefined" && "Notification" in window) {
          if (Notification.permission === "granted") {
            new Notification(notifTitle, {
              body: notifBody,
              icon: "/alarm.png",
            });
          }
        }
      } catch (err) {
        console.error("Poll error:", err);
      }
    }, 1500);

    return () => clearInterval(interval);
  }, [lastConfidence, lastPest, lastFrame]);

  return (
    <>
      {toastMessage && <Toast message={toastMessage} />}

      <audio ref={audioRef} src="/alert.mp3" preload="auto" />

      <div
        ref={ref}
        className={`bg-gradient-to-br from-red-100 to-orange-200 rounded-2xl shadow-lg p-6 border-2 border-red-300 transition-all duration-900 ${
          isVisible ? "translate-y-0 opacity-100" : "-translate-y-20 opacity-0"
        }`}
      >
        {/* Header */}
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 bg-gradient-to-br from-red-500 to-orange-500 rounded-xl flex items-center justify-center animate-pulse">
            <span className="text-2xl">🚨</span>
          </div>

          <div>
            <h3 className="text-xl font-bold text-red-700">
              URGENT: Active Pest Advisory
            </h3>
            <span className="text-xs font-semibold text-red-600 bg-red-100 px-2 py-1 rounded-full">
              HIGH PRIORITY
            </span>
          </div>
        </div>

        {/* Advisory Details */}
        <div className="bg-white/60 rounded-xl p-4 mb-4 border border-red-200">
          <h4 className="font-bold text-red-800 text-lg mb-1">
            {alertData ? `Pest: ${alertData.pest}` : "No Active Pest Detected"}
          </h4>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-red-600">⏰</span>
              <span className="text-sm">{alertData?.time ?? "--"}</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-red-600">📊</span>
              <span className="text-sm">
                Confidence: {alertData?.confidence ?? 0}%
              </span>
            </div>
          </div>

          <div className="bg-red-50 rounded-lg p-3 mt-3">
            <p className="text-sm text-red-800 font-medium">
              ⚠️{" "}
              {alertData
                ? "Immediate action recommended"
                : "System monitoring…"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setTreatmentOpen(true)}
          disabled={!alertData}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-red-600 to-red-500 text-white font-bold text-center hover:shadow-lg hover:scale-105 transition-all flex items-center justify-center gap-2 disabled:opacity-55 disabled:cursor-not-allowed"
        >
          🛡️ VIEW TREATMENT OPTIONS
        </button>
        {alertData && (
          <button
            onClick={() =>
              saveHighestPestToDb(
                alertData.pest,
                alertData.confidence,
                alertData.time
              )
            }
            className="w-full py-3 rounded-xl bg-green-600 text-white font-bold mt-3 hover:bg-green-700 transition-all"
          >
            💾 SAVE TO DATABASE
          </button>
        )}

        <TreatmentModal
          open={treatmentOpen}
          onClose={() => setTreatmentOpen(false)}
          pestLabel={alertData?.pest ?? ""}
          confidencePercent={alertData?.confidence ?? 0}
        />
      </div>
    </>
  );
}
