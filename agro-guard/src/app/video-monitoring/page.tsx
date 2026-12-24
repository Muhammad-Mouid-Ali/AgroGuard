"use client";

import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Upload, Smartphone, Webcam, AudioLines } from "lucide-react";
import RequireAuth from "@/components/auth/RequireAuth";

export default function VideoMonitoringPage() {
  return (
    <RequireAuth>
      <>
        <Header />

        {/* Page Wrapper */}
        <div className="min-h-screen bg-quaternary pt-36 pb-20">
          <div className="max-w-6xl mx-auto px-6">
            {/* Title Section */}
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-primary mb-3 tracking-tight">
              Agriculture Monitoring
            </h1>

            <p className="text-secondary text-lg md:text-xl max-w-2xl leading-relaxed">
              Choose how you want to monitor pests (video or audio)
            </p>

            <div className="h-1.5 w-52 bg-gradient-to-r from-tertiary to-secondary rounded-full mt-5" />

            {/* Options Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-8 md:gap-10 mt-12 md:mt-14">
              {/* Upload Video Card */}
              <Link
                href="/dashboard?method=upload"
                className="group bg-white rounded-3xl shadow-lg p-8 border border-tertiary/30
              hover:shadow-2xl hover:scale-[1.02] hover:border-tertiary transition-all duration-300 ease-out"
              >
                <div className="flex flex-col gap-5">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-secondary shadow-md flex items-center justify-center">
                    <Upload className="text-white" size={32} />
                  </div>

                  <h2 className="text-2xl font-bold text-primary group-hover:text-secondary transition-all">
                    Upload Video
                  </h2>

                  <p className="text-secondary/80 text-sm leading-relaxed">
                    Upload a pre-recorded video from your device and let AgroGuard
                    detect pests automatically.
                  </p>

                  <span className="text-tertiary font-semibold mt-2 group-hover:text-secondary transition-colors">
                    Select →
                  </span>
                </div>
              </Link>

              {/* Upload Audio Card */}
              <Link
                href="/dashboard?method=audio"
                className="group bg-white rounded-3xl shadow-lg p-8 border border-tertiary/30
              hover:shadow-2xl hover:scale-[1.02] hover:border-tertiary transition-all duration-300 ease-out"
              >
                <div className="flex flex-col gap-5">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-700 to-green-500 shadow-md flex items-center justify-center">
                    <AudioLines className="text-white" size={32} />
                  </div>

                  <h2 className="text-2xl font-bold text-primary group-hover:text-secondary transition-all">
                    Upload Audio
                  </h2>

                  <p className="text-secondary/80 text-sm leading-relaxed">
                    Upload an audio recording and run pest detection with your
                    audio model (`data.pkl`). Logs, advisory, and reports update
                    the same way as video monitoring.
                  </p>

                  <span className="text-tertiary font-semibold mt-2 group-hover:text-secondary transition-colors">
                    Select →
                  </span>
                </div>
              </Link>

              {/* Mobile Camera */}
              <Link
                href="/dashboard?method=mobile"
                className="group bg-white rounded-3xl shadow-lg p-8 border border-tertiary/30
              hover:shadow-2xl hover:scale-[1.02] hover:border-tertiary transition-all duration-300 ease-out"
              >
                <div className="flex flex-col gap-5">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-secondary to-tertiary shadow-md flex items-center justify-center">
                    <Smartphone className="text-white" size={32} />
                  </div>

                  <h2 className="text-2xl font-bold text-primary group-hover:text-secondary transition-all">
                    Mobile Camera
                  </h2>

                  <p className="text-secondary/80 text-sm leading-relaxed">
                    Use your smartphone as a wireless IP camera and stream
                    real-time video into AgroGuard.
                  </p>

                  <span className="text-tertiary font-semibold mt-2 group-hover:text-secondary transition-colors">
                    Select →
                  </span>
                </div>
              </Link>

              {/* Webcam / USB */}
              <Link
                href="/dashboard?method=webcam"
                className="group bg-white rounded-3xl shadow-lg p-8 border border-tertiary/30
              hover:shadow-2xl hover:scale-[1.02] hover:border-tertiary transition-all duration-300 ease-out"
              >
                <div className="flex flex-col gap-5">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-tertiary to-primary shadow-md flex items-center justify-center">
                    <Webcam className="text-white" size={32} />
                  </div>

                  <h2 className="text-2xl font-bold text-primary group-hover:text-secondary transition-all">
                    Laptop / USB Camera
                  </h2>

                  <p className="text-secondary/80 text-sm leading-relaxed">
                    Use your computer’s webcam or a connected USB camera for live
                    pest monitoring.
                  </p>

                  <span className="text-tertiary font-semibold mt-2 group-hover:text-secondary transition-colors">
                    Select →
                  </span>
                </div>
              </Link>
            </div>
          </div>
        </div>

        <Footer />
      </>
    </RequireAuth>
  );
}
