"use client";

import { useEffect, useRef, useState } from "react";
import {
  Camera,
  BarChart3,
  AlertTriangle,
  Lightbulb,
} from "lucide-react";
import Link from "next/link";

export default function Process() {
  const [isVisible, setIsVisible] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setIsVisible(true),
      { threshold: 0.2 }
    );

    if (sectionRef.current) observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  const processSteps = [
    {
      icon: Camera,
      title: "Camera Detection",
      description:
        "AI-powered field cameras continuously scan and capture high-resolution crop images 24/7.",
      color: "from-secondary to-tertiary",
    },
    {
      icon: BarChart3,
      title: "Log Analysis",
      description:
        "Machine-learning algorithms analyze visual patterns and match them against disease datasets.",
      color: "from-primary to-secondary",
    },
    {
      icon: AlertTriangle,
      title: "Generate Alert",
      description:
        "Instant alerts delivered to your app with location tracking and severity indicators.",
      color: "from-tertiary to-primary",
    },
    {
      icon: Lightbulb,
      title: "Smart Solution",
      description:
        "AgroGuard suggests actionable treatments, dosage, and timing—customized for your crop.",
      color: "from-primary to-quaternary",
    },
  ];

  return (
    <section
      ref={sectionRef}
      id="process"
      className="w-full py-24 px-6 md:px-10 bg-quaternary"
    >
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col lg:flex-row gap-16">

          {/* LEFT SIDE — TIMELINE */}
          <div
            className={`lg:w-[60%] relative transition-all duration-1000 ${
              isVisible
                ? "translate-x-0 opacity-100"
                : "translate-x-12 opacity-0"
            }`}
          >
            {/* Vertical Line */}
            <div className="absolute left-8 top-8 bottom-8 w-1 bg-gradient-to-b from-tertiary/50 via-secondary/40 to-primary/50 rounded-full hidden md:block" />

            <div className="space-y-12">
              {processSteps.map((step, index) => {
                const Icon = step.icon;

                return (
                  <div key={index} className="relative flex gap-6 md:gap-10">

                    {/* Number Badge */}
                    <div
                      className={`relative z-10 flex items-center justify-center w-14 h-14 rounded-full bg-gradient-to-br ${step.color} shadow-lg text-white font-bold text-xl`}
                    >
                      {index + 1}
                    </div>

                    {/* Card */}
                    <div className="group flex-1 bg-white/70 backdrop-blur-md border border-secondary/30 rounded-3xl p-7 shadow-md hover:shadow-2xl transition-all duration-300">
                      {/* Shine effect */}
                      <div className="absolute inset-0 opacity-0 group-hover:opacity-10 bg-gradient-to-r from-white to-transparent rounded-3xl pointer-events-none transition-opacity" />

                      <div className="flex items-start gap-5">
                        {/* Icon */}
                        <div
                          className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${step.color} flex items-center justify-center shadow-md`}
                        >
                          <Icon className="text-white" size={26} />
                        </div>

                        <div>
                          <h3 className="text-2xl font-bold text-primary group-hover:text-secondary transition-colors">
                            {step.title}
                          </h3>
                          <p className="text-secondary/80 mt-2 leading-relaxed">
                            {step.description}
                          </p>
                        </div>
                      </div>

                      {/* Arrow to next step */}
                      {index !== processSteps.length - 1 && (
                        <div className="absolute right-6 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-all">
                          <div className="w-4 h-4 border-t-4 border-r-4 border-secondary/50 rotate-45"></div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT SIDE — TEXT */}
          <div
            className={`lg:w-[40%] flex flex-col justify-center transition-all duration-1000 ${
              isVisible
                ? "translate-x-0 opacity-100"
                : "-translate-x-12 opacity-0"
            }`}
          >
            <h2 className="text-5xl font-bold text-primary leading-tight mb-6">
              Our Process
            </h2>

            <p className="text-lg text-secondary/90 leading-relaxed mb-8">
              Powered by advanced AI and continuous data monitoring, our process
              ensures precision and fast decision-making before crop issues
              escalate.
            </p>

            <div className="h-1.5 w-24 bg-gradient-to-r from-tertiary to-primary rounded-full mb-6" />

            <Link
              href="#services"
              className="text-lg font-semibold text-primary hover:text-secondary transition-colors"
            >
              Explore Our Services →
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
