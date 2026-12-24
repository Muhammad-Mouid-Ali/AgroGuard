"use client";

import { useState } from "react";

export default function MobileCamera() {
  const [ipUrl, setIpUrl] = useState("");
  const [streamUrl, setStreamUrl] = useState("");

  const handleConnect = () => {
    if (!ipUrl.trim()) {
      alert("Please enter a valid IP Camera URL");
      return;
    }
    setStreamUrl(ipUrl.trim());
  };

  return (
    <div className="w-full grid grid-cols-1 lg:grid-cols-3 gap-10">

      {/* LEFT SIDE — INSTRUCTIONS */}
      <div className="lg:col-span-1">
        <div className="bg-white rounded-2xl shadow-xl border border-tertiary/30 p-6">

          <h2 className="text-2xl font-bold text-primary mb-4">
            How to Use Phone as a Camera 📱
          </h2>

          <ol className="space-y-4 text-secondary text-sm">
            <li>
              <span className="font-bold text-primary">1. Install IP Camera App</span>
              <ul className="ml-4 list-disc mt-1">
                <li>DroidCam</li>
              </ul>
            </li>

            <li>
              <span className="font-bold text-primary">2. Connect to Same WiFi</span>
            </li>

            <li>
              <span className="font-bold text-primary">3. Start Server</span>
              <p className="ml-4 mt-1">Copy the IP shown in the app.</p>
            </li>

            <li>
              <span className="font-bold text-primary">4. Paste & Connect</span>
              <p className="ml-4 mt-1">Example: http://192.168.xx.xxx:8080/video</p>
            </li>

            <li>
              <span className="font-bold text-primary">5. Live Feed Appears</span>
            </li>

            <li>Detection, Alerts, and Logging coming next!</li>
          </ol>

        </div>
      </div>

      {/* RIGHT SIDE — CAMERA INPUT + STREAM */}
      <div className="lg:col-span-2">
        
        <h1 className="text-4xl font-bold text-primary mb-4">Mobile Camera</h1>

        <p className="text-secondary mb-6">
          Enter your phone&apos;s IP camera URL (e.g.
          <span className="font-mono text-sm"> http://192.168.x.x:8080/video</span>).
          After connecting, the live stream will appear below.
        </p>

        <div className="bg-white rounded-2xl shadow-lg p-6 border border-tertiary/30 space-y-4">

          {/* URL Input */}
          <input
            type="text"
            value={ipUrl}
            onChange={(e) => setIpUrl(e.target.value)}
            placeholder="http://192.168.x.x:8080/video"
            className="w-full border border-tertiary/40 rounded-lg p-3"
          />

          {/* Connect Button */}
          <button
            onClick={handleConnect}
            className="px-6 py-2 rounded-lg bg-secondary text-tertiary font-semibold hover:bg-secondary/80 transition-colors"
          >
            Connect
          </button>

          {/* Live Stream Viewer */}
          <div className="mt-6 bg-black/80 rounded-xl h-64 flex items-center justify-center overflow-hidden">
            {streamUrl ? (
              <img
                src={streamUrl}
                alt="Live Stream"
                className="w-full h-full object-cover rounded-xl"
              />
            ) : (
              <p className="text-quaternary text-sm">
                Live stream preview will appear here.
              </p>
            )}
          </div>

        </div>
      </div>

    </div>
  );
}
