"use client";

import MonitoringBox from "@/components/DashBoard/MonitoringBox";
import PestAdvisory from "@/components/DashBoard/PestAdvisory";
import DailySummary from "@/components/DashBoard/DailySummary";
import PestTrends from "@/components/DashBoard/PestTrends";
import EnvironmentConditions from "@/components/DashBoard/EnviormentConditions";
import UploadVideoPage from "@/components/VideoInputs/upload/page";
import UploadAudioPage from "@/components/AudioInputs/upload/page";
import Webcam from "@/components/VideoInputs/webcam/page";
import Mobile from "@/components/VideoInputs/MobileCamera/page";
import SystemLogs from "@/components/DashBoard/SystemLogs";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  MonitorSmartphone,
  ActivitySquare,
  LayoutDashboard,
  MessageCircle,
} from "lucide-react";
import { Suspense, useEffect, useRef } from "react";
import RequireAuth from "@/components/auth/RequireAuth";
import Spinner from "@/components/common/spinner";
import { SERVER_BASE } from "@/lib/api-config";

declare global {
  interface Window {
    __agroDailySummaryState?: {
      totalDetections: number;
      highestConfidence: number;
      detectedPests: string[];
      detectionStats?: Array<{
        label: string;
        maxConfidence: number;
        count: number;
      }>;
    };
  }
}



export default function DashboardPage() {
  return (
    <RequireAuth>
      <Suspense
        fallback={
          <div className="min-h-screen flex flex-col items-center justify-center bg-quaternary gap-4 pt-24">
            <Spinner />
            <p className="text-secondary text-sm">Loading dashboard…</p>
          </div>
        }
      >
        <DashboardContent />
      </Suspense>
    </RequireAuth>
  );
}

function DashboardContent() {
  const params = useSearchParams();
  const method = params.get("method");
  /** One-shot per mount: clear before children read window snapshot (any navigation into /dashboard). */
  const clearedOnMountRef = useRef(false);

  if (typeof window !== "undefined") {
    if (!clearedOnMountRef.current) {
      clearedOnMountRef.current = true;
      window.__agroDailySummaryState = {
        totalDetections: 0,
        highestConfidence: 0,
        detectedPests: [],
        detectionStats: [],
      };
    }
  }

  useEffect(() => {
    queueMicrotask(() => {
      window.dispatchEvent(new CustomEvent("agro-dashboard-clear-detections"));
    });
    fetch(`${SERVER_BASE}/reset-pest`).catch(() => {});
    return () => {
      clearedOnMountRef.current = false;
    };
  }, []);

  return (
    <>
      <Header />

      {/* Dashboard Wrapper */}
      <div className="min-h-screen bg-quaternary pt-32 pb-20">
        <div className="max-w-7xl mx-auto px-6">

          {/* ---------------------------------------------- */}
          {/* DASHBOARD TITLE */}
          {/* ---------------------------------------------- */}
          <div className="mb-12">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-4">
                <LayoutDashboard size={40} className="text-primary" />
                <h1 className="text-5xl font-extrabold text-primary tracking-tight">
                  Dashboard
                </h1>
              </div>
              <Link
                href="/chat"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-white bg-gradient-to-br from-green-600 to-green-800 shadow-lg hover:shadow-xl hover:scale-[1.02] transition-all shrink-0"
              >
                <MessageCircle size={22} />
                Ask Agro-Guard AI
              </Link>
            </div>

            <p className="text-secondary text-lg mt-2">
              Monitor, analyze, and manage your agricultural intelligence system
            </p>

            <div className="h-1.5 w-40 bg-gradient-to-r from-tertiary to-secondary rounded-full mt-4" />
          </div>

          {/* ---------------------------------------------- */}
          {/* TOP SECTION — VIDEO MONITORING + LOGS */}
          {/* ---------------------------------------------- */}
          <div className="flex flex-col lg:flex-row gap-10">

            {/* LEFT — Video / Input Area */}
            <div className="lg:w-[70%]">
              <div className="bg-white rounded-3xl shadow-xl border border-tertiary/30 p-6 lg:p-8">

                <div className="flex items-center gap-3 mb-6">
                  <MonitorSmartphone size={28} className="text-secondary" />
                  <h2 className="text-3xl font-bold text-primary">
                    Monitoring
                  </h2>
                </div>

                {/* Render based on query param */}
                {method === "mobile" ? (
                  <Mobile />
                ) : method === "upload" ? (
                  <UploadVideoPage />
                ) : method === "webcam" ? (
                  <Webcam />
                ) : method === "audio" ? (
                  <UploadAudioPage />
                ) : (
                  <MonitoringBox />
                )}
              </div>
            </div>

            {/* RIGHT — Live System Logs */}
            <div className="lg:w-[30%]">
              <div className="bg-white rounded-3xl shadow-xl border border-tertiary/30 p-6 lg:p-8">
                <div className="flex items-center gap-3 mb-6">
                  <ActivitySquare size={26} className="text-secondary" />
                  <h2 className="text-2xl font-bold text-primary">
                    System Logs
                  </h2>
                </div>

                <SystemLogs />
              </div>
            </div>

          </div>

          {/* ---------------------------------------------- */}
          {/* MID SECTION — CONDITIONS, ADVISORY, SUMMARY */}
          {/* ---------------------------------------------- */}
          <div className="bg-secondary/10 backdrop-blur-lg rounded-3xl shadow-inner mt-16 py-12 px-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <EnvironmentConditions />
              <PestAdvisory />
              <DailySummary />
            </div>
          </div>

          {/* ---------------------------------------------- */}
          {/* BOTTOM SECTION — TRENDS */}
          {/* ---------------------------------------------- */}
          <div className="mt-16">
            <div className="bg-white rounded-3xl shadow-xl border border-tertiary/30 p-8">
              <h2 className="text-3xl font-bold text-primary mb-6">
                Pest Trends & Analytics
              </h2>

              <PestTrends />
            </div>
          </div>

        </div>
      </div>

      <Footer />
    </>
  );
}
