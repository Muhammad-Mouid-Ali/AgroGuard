"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";


export default function MonitoringBox() {
  const [isVisible, setIsVisible] = useState(false);
  const ref = useRef<HTMLElement>(null);
   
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

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => {
      if (ref.current) {
        observer.unobserve(ref.current);
      }
    };
  }, []);

  return (
    <section 
      ref={ref}
      className={`w-full py-12 transition-all duration-700 ${
        isVisible ? "translate-y-0 opacity-100" : "-translate-y-20 opacity-0"
      }`}>
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Left Side - Camera Feed (70%) */}
          <div className="lg:w-[70%]">
            <div className="bg-gradient-to-br from-primary to-secondary rounded-2xl shadow-xl shadow-primary/20 overflow-hidden h-full border-2 border-tertiary/50">
              <div className="bg-gradient-to-r from-secondary to-tertiary p-4 border-b border-tertiary/30">
                <h2 className="text-quaternary text-xl font-semibold">Camera Feed</h2>
              </div>
             
              <div className="p-6">
                <div className="bg-gradient-to-br from-tertiary/30 to-secondary/20 rounded-2xl h-full flex flex-col items-center justify-center border-2 border-tertiary/20 shadow-inner">
                  {/* Camera placeholder */}
                  <div className="bg-gradient-to-br from-quaternary/40 to-quaternary/20 rounded-2xl w-full h-64 flex items-center justify-center mb-3 border border-tertiary/30 shadow-md">
                    <p className="text-secondary font-medium">Camera Feed</p>
                  </div>
                 
                  {/* Controls */}
                 <div className="flex space-x-4 mb-3">
  <Link
    href="/video-monitoring"
    className="bg-gradient-to-r from-secondary to-tertiary text-quaternary px-4 py-2 rounded-md hover:opacity-90 transition-opacity shadow-md text-center"
  >
    Start Monitoring
  </Link>
  <button className="bg-gradient-to-r from-tertiary to-secondary text-quaternary px-4 py-2 rounded-md hover:opacity-90 transition-opacity shadow-md">
    Take Snapshot
  </button>
</div>

                </div>
              </div>
            </div>
          </div>
          
          {/* Right Side - Logs (30%) */}
          <div className="lg:w-[30%]">
            <div className="bg-gradient-to-bl from-primary to-secondary rounded-2xl shadow-xl shadow-primary/20 overflow-hidden h-full flex flex-col border-2 border-tertiary/50">
              <div className="bg-gradient-to-r from-secondary/80 to-tertiary/70 p-4 border-b border-tertiary/30">
                <h3 className="text-quaternary font-medium">System Logs</h3>
              </div>
             
              <div className="flex-1 overflow-y-auto scrollbar-hide p-4 bg-gradient-to-b from-primary/90 to-secondary/80">
                <div className="space-y-3">
                  {/* Sample log entries with gradient */}
                  <div className="p-3 rounded-2xl relative overflow-hidden shadow-md border border-tertiary/30">
                    <div 
                      className="absolute inset-0"
                      style={{
                        backgroundImage: 'linear-gradient(135deg, rgba(120, 148, 97, 0.7) 0%, rgba(80, 98, 58, 0.7) 100%)',
                      }}
                    />
                    <div className="relative z-10">
                      <p className="text-quaternary/90 text-xs">2023-10-19 17:52:08</p>
                      <p className="text-quaternary font-medium">System started</p>
                    </div>
                  </div>
                  
                  <div className="p-3 rounded-2xl relative overflow-hidden shadow-md border border-tertiary/30">
                    <div 
                      className="absolute inset-0"
                      style={{
                        backgroundImage: 'linear-gradient(135deg, rgba(120, 148, 97, 0.7) 0%, rgba(80, 98, 58, 0.7) 100%)',
                      }}
                    />
                    <div className="relative z-10">
                      <p className="text-quaternary/90 text-xs">2023-10-19 17:52:15</p>
                      <p className="text-quaternary font-medium">Camera connected</p>
                    </div>
                  </div>
                  
                  <div className="p-3 rounded-2xl relative overflow-hidden shadow-md border border-tertiary/30">
                    <div 
                      className="absolute inset-0"
                      style={{
                        backgroundImage: 'linear-gradient(135deg, rgba(120, 148, 97, 0.7) 0%, rgba(80, 98, 58, 0.7) 100%)',
                      }}
                    />
                    <div className="relative z-10">
                      <p className="text-quaternary/90 text-xs">2023-10-19 17:52:23</p>
                      <p className="text-quaternary font-medium">Monitoring started</p>
                    </div>
                  </div>
                  
                  <div className="p-3 rounded-2xl relative overflow-hidden shadow-md border border-tertiary/30">
                    <div 
                      className="absolute inset-0"
                      style={{
                        backgroundImage: 'linear-gradient(135deg, rgba(120, 148, 97, 0.7) 0%, rgba(80, 98, 58, 0.7) 100%)',
                      }}
                    />
                    <div className="relative z-10">
                      <p className="text-quaternary/90 text-xs">2023-10-19 17:53:01</p>
                      <p className="text-quaternary font-medium">Motion detected</p>
                    </div>
                  </div>
                  
                  <div className="p-3 rounded-2xl relative overflow-hidden shadow-md border border-tertiary/30">
                    <div 
                      className="absolute inset-0"
                      style={{
                        backgroundImage: 'linear-gradient(135deg, rgba(120, 148, 97, 0.7) 0%, rgba(80, 98, 58, 0.7) 100%)',
                      }}
                    />
                    <div className="relative z-10">
                      <p className="text-quaternary/90 text-xs">2023-10-19 17:53:45</p>
                      <p className="text-quaternary font-medium">Recording in progress...</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}