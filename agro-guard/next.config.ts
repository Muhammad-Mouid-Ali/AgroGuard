import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname),
  // Hides optional parts on sites where they are not set up.
  env: {
    NEXT_PUBLIC_SOUND_ENABLED: String(Boolean(process.env.MODEL_BACKEND_URL)),
    NEXT_PUBLIC_DISEASE_CHECK_ENABLED: String(Boolean(process.env.CROP_HEALTH_API_KEY)),
  },
};

export default nextConfig;
