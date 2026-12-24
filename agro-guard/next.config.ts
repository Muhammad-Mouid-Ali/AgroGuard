import type { NextConfig } from "next";
import path from "path";

const production = process.env.NODE_ENV === "production";

/** Everything the site loads comes from the site itself. */
const contentPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "media-src 'self' blob:",
  "connect-src 'self' blob: data:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  // These two let the browser run the pest model on several threads.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=()" },
  // The development server needs eval, so the policy applies to real builds only.
  ...(production ? [{ key: "Content-Security-Policy", value: contentPolicy }] : []),
];

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname),
  poweredByHeader: false,
  // Hides optional parts on sites where they are not set up.
  env: {
    NEXT_PUBLIC_SOUND_ENABLED: String(Boolean(process.env.MODEL_BACKEND_URL)),
    NEXT_PUBLIC_DISEASE_CHECK_ENABLED: String(Boolean(process.env.CROP_HEALTH_API_KEY)),
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // The model and its runtime are about 25 MB, so repeat visits should not fetch them again.
        source: "/:dir(models|ort)/:file*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/video-monitoring", destination: "/detect", permanent: false },
      { source: "/dashboard", destination: "/records", permanent: false },
      { source: "/dashboard/detailed-report", destination: "/records", permanent: false },
      { source: "/chatbot", destination: "/chat", permanent: false },
    ];
  },
};

export default nextConfig;
