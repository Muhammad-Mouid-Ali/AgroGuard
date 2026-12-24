/** Optional parts of the app. next.config.ts sets these at build time. */

/** Needs the Python model server. */
export const SOUND_ENABLED = process.env.NEXT_PUBLIC_SOUND_ENABLED === "true";

/** Needs a Kindwise crop.health key. */
export const DISEASE_CHECK_ENABLED = process.env.NEXT_PUBLIC_DISEASE_CHECK_ENABLED === "true";
