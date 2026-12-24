"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import GuestButton from "@/components/auth/GuestButton";
import { DISEASE_CHECK_ENABLED } from "@/lib/features";

export default function Services() {
  const [isVisible, setIsVisible] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
        }
      },
      { threshold: 0.2 }
    );

    if (sectionRef.current) {
      observer.observe(sectionRef.current);
    }

    return () => {
      if (sectionRef.current) {
        observer.unobserve(sectionRef.current);
      }
    };
  }, []);

  const services = [
    {
      title: "Pest Detection",
      description:
        "Finds 102 kinds of crop pest in a photo, a video or a live camera view. It runs in your browser, so nothing is uploaded.",
      image: "https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=800&q=80",
      href: "/video-monitoring",
    },
    {
      title: "Farming Assistant",
      description:
        "Answers questions from a library of trusted documents and shows its sources. It says so when it has no answer.",
      image: "https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=800&q=80",
      href: "/chat",
    },
    {
      title: "Crop Disease Check",
      description:
        "Suggests likely diseases from a leaf photo, using the outside service Kindwise crop.health.",
      image: "https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=800&q=80",
      href: "/crop-disease",
    },
  ].filter((service) => DISEASE_CHECK_ENABLED || service.href !== "/crop-disease");

  return (
    <section 
      ref={sectionRef}
      id="services"
      className="w-full bg-quaternary py-26 px-6 lg:py-20"
    >
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col lg:flex-row gap-12">
          {/* Left Side - Service Text Content (30%) */}
          <div 
            className={`lg:w-[30%] flex flex-col justify-center transition-all duration-1000 ${
              isVisible ? "translate-x-0 opacity-100" : "-translate-x-20 opacity-0"
            }`}
          >
            <h2 className="text-5xl font-bold text-primary mb-6">
              Our Services
            </h2>
            <p className="text-lg text-secondary leading-relaxed mb-8">
              Spot pests early and find out what to do about them.
            </p>
            <GuestButton
              to="/dashboard"
              className="self-start mb-8 px-6 py-3 rounded-xl bg-primary text-quaternary font-semibold hover:bg-secondary transition-colors"
            />
            <div className="h-1 w-20 bg-gradient-to-r from-tertiary to-secondary rounded-full" />
          </div>

          {/* Right Side - Service Cards (70%) */}
          <div 
            className={`lg:w-[70%] grid grid-cols-1 md:grid-cols-2 gap-6 transition-all duration-1000 delay-300 ${
              isVisible ? "translate-x-0 opacity-100" : "translate-x-20 opacity-0"
            }`}
          >
            {services.map((service, index) => {
              const inner = (
                <>
                  <div className="flex flex-col h-full">
                    {/* Image Section (70%) */}
                    <div className="h-48 overflow-hidden relative">
                      <img
                        src={service.image}
                        alt={service.title}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-primary/60 to-transparent" />
                    </div>

                    {/* Text Section (30%) */}
                    <div className="p-6 flex-1 flex flex-col justify-between bg-gradient-to-br from-white to-quaternary/30">
                      <div>
                        <h3 className="text-xl font-bold text-primary mb-3 group-hover:text-secondary transition-colors">
                          {service.title}
                        </h3>
                        <p className="text-sm text-secondary/80 leading-relaxed">
                          {service.description}
                        </p>
                      </div>
                      <div className="mt-4 inline-flex items-center text-tertiary font-semibold group-hover:text-secondary transition-colors">
                        Learn More
                        <span className="ml-2 group-hover:translate-x-2 transition-transform">→</span>
                      </div>
                    </div>
                  </div>
                </>
              );
              const cardClass =
                "bg-white rounded-2xl overflow-hidden border-2 border-tertiary/30 hover:border-tertiary hover:shadow-xl hover:shadow-tertiary/20 transition-all duration-300 group block";

              return "href" in service && service.href ? (
                <Link key={index} href={service.href} className={cardClass}>
                  {inner}
                </Link>
              ) : (
                <div key={index} className={cardClass}>
                  {inner}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}