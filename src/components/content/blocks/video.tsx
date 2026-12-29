// src/components/content/blocks/video.tsx
// A YouTube video. Only its picture is on the page; YouTube's player, which is heavy, comes when
// someone presses it.
"use client";

import { Play } from "lucide-react";
import { useState } from "react";
import type { BlockAttrs } from "@/lib/content/blocks";

export function VideoBlock({
  id,
  title,
  still,
}: BlockAttrs<"video"> & { still?: boolean }) {
  const [playing, setPlaying] = useState(false);
  const name = title || "Video";
  const Frame = still ? "span" : "button";
  return (
    <figure>
      <div className="relative aspect-video overflow-hidden rounded-xl border bg-black">
        {playing ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
            title={name}
            allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            className="absolute inset-0 size-full"
          />
        ) : (
          <Frame
            {...(still
              ? {}
              : {
                  type: "button" as const,
                  onClick: () => setPlaying(true),
                  "aria-label": `Play: ${name}`,
                })}
            className="group absolute inset-0 grid size-full place-items-center outline-none focus-visible:ring-4 focus-visible:ring-primary/60 focus-visible:ring-inset"
          >
            {/* biome-ignore lint/performance/noImgElement: YouTube's own picture, in one size */}
            <img
              src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}
              alt=""
              loading="lazy"
              className="absolute inset-0 size-full object-cover opacity-90 transition-opacity group-hover:opacity-100"
            />
            <span className="relative grid size-16 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform group-hover:scale-105">
              <Play className="ml-1 size-7 fill-current" aria-hidden="true" />
            </span>
          </Frame>
        )}
      </div>
      {title ? (
        <figcaption className="mt-2 text-center text-sm text-muted-foreground">
          {title}
        </figcaption>
      ) : null}
    </figure>
  );
}
