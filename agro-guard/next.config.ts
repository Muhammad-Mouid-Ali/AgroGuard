import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // Ignore ALL TypeScript errors in production
  typescript: {
    ignoreBuildErrors: true,
  },

  // Ignore ALL ESLint errors in production
  eslint: {
    ignoreDuringBuilds: true,
  },

  // Fix workspace root warning
  outputFileTracingRoot: path.join(__dirname),

  // Model backend is proxied via app/api/model-backend/[...path]/route.ts
  // (rewrites to http://127.0.0.1:8000 are unreliable with Turbopack).
};

export default nextConfig;
