"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import BoxedPhoto from "@/components/detect/BoxedPhoto";
import { SAMPLES } from "@/lib/samples";

/** Real results of the app's model on the sample photos, stored so the page loads quickly. */
export default function HeroDemo() {
  const [index, setIndex] = useState(0);
  const sample = SAMPLES[index];
  return (
    <figure>
      <div className="grid h-72 place-items-center overflow-hidden rounded-xl bg-ink sm:h-96">
        <BoxedPhoto
          key={sample.id}
          src={sample.src}
          alt={sample.shows}
          finds={sample.finds.slice(0, 1)}
          className="max-h-72 sm:max-h-96"
        />
      </div>
      <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex gap-2" role="group" aria-label="Sample photos">
          {SAMPLES.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-label={s.shows}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
              className="size-13 overflow-hidden rounded-lg opacity-70 hover:opacity-100 aria-pressed:opacity-100 aria-pressed:ring-3 aria-pressed:ring-mustard"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- small local file */}
              <img src={s.src} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
        <Link
          href={`/detect?sample=${sample.id}`}
          className="flex min-h-11 items-center gap-1.5 font-semibold text-mustard underline-offset-4 hover:underline"
        >
          Run the model on this photo <ArrowRight size={18} aria-hidden />
        </Link>
        <p className="w-full text-sm text-white/75">
          Real result. The photo shows: {sample.shows.toLowerCase()}. Photo: {sample.credit}.
        </p>
      </figcaption>
    </figure>
  );
}
