"use client";

import type { Ref } from "react";
import type { Sample } from "@/lib/samples";
import { speciesInfo, SURE_SCORE } from "@/lib/species";

type Props = {
  src: string;
  alt: string;
  finds: Sample["finds"];
  imageRef?: Ref<HTMLImageElement>;
  onLoad?: () => void;
  onError?: () => void;
  /** Limits the height, for example `max-h-96`. */
  className?: string;
};

/** A photo with the model's boxes. Solid means sure, dashed means not sure. */
export default function BoxedPhoto({ src, alt, finds, imageRef, onLoad, onError, className }: Props) {
  return (
    <div className="relative mx-auto w-fit overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element -- local files and blob: addresses */}
      <img
        ref={imageRef}
        src={src}
        alt={alt}
        onLoad={onLoad}
        onError={onError}
        className={`block h-auto w-auto max-w-full ${className ?? ""}`}
      />
      {finds.map((f, i) => {
        const sure = f.confidence >= SURE_SCORE;
        const helpful = speciesInfo(f.label).role === "helpful";
        const colour = !sure ? "border-mustard" : helpful ? "border-leaf" : "border-pest";
        const tag = !sure ? "bg-mustard text-ink" : helpful ? "bg-leaf text-white" : "bg-pest text-white";
        const name = speciesInfo(f.label).name;
        return (
          <div
            key={i}
            className={`absolute rounded-sm border-3 ${colour} ${sure ? "" : "border-dashed"}`}
            style={{
              left: `${f.x1 * 100}%`,
              top: `${f.y1 * 100}%`,
              width: `${(f.x2 - f.x1) * 100}%`,
              height: `${(f.y2 - f.y1) * 100}%`,
            }}
          >
            <span
              className={`absolute px-2 py-0.5 text-sm font-semibold whitespace-nowrap ${tag} ${
                f.x1 > 0.55 ? "-right-[3px]" : "-left-[3px]"
              } ${f.y1 > 0.09 ? "bottom-full" : "-top-[3px]"}`}
            >
              {sure ? name : `Not sure: ${name}?`} {Math.round(f.confidence * 100)}%
            </span>
          </div>
        );
      })}
    </div>
  );
}
