// src/components/admin/website/slide-preview.tsx
// The slider of the home page with just this slide, scaled down to fit. It's laid out by its
// own width, so it shows both a computer and a phone. Nothing in it can be pressed.
"use client";

import { useEffect, useRef, useState } from "react";
import { FormSection } from "@/components/admin/shared/forms/form-section";
import { HeroSlider } from "@/components/home/hero-slider";
import type { HeroSlide } from "@/lib/catalog/hero";
import { cn } from "@/lib/utils";
import { pickButton, pickedButton } from "./content-form";

const views = {
  computer: { label: "Computer", width: 1280, scale: 0.75 },
  phone: { label: "Phone", width: 390, scale: 0.8 },
};

export function SlidePreview({
  slide,
  place,
}: {
  slide: HeroSlide;
  /** Its place in the slider, from 0. */
  place: { index: number; total: number };
}) {
  const [view, setView] = useState<keyof typeof views>("computer");
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: 0.75, height: 490 });
  const { width, scale: most } = views[view];

  useEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const measure = () => {
      const scale = Math.min(most, o.clientWidth / width);
      setFit({ scale, height: Math.ceil(i.offsetHeight * scale) });
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(o);
    watch.observe(i);
    return () => watch.disconnect();
  }, [width, most]);

  // On a phone, the phone's version is the one that can be read
  useEffect(() => {
    if ((outer.current?.clientWidth ?? 640) < 480) setView("phone");
  }, []);

  return (
    <FormSection
      title="How it looks"
      description="It follows what you type."
      actions={
        <fieldset className="flex gap-1.5" aria-label="Show it on a">
          {(["computer", "phone"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={cn(
                pickButton,
                "outline-none focus-visible:ring-4 focus-visible:ring-primary/15",
                view === v && pickedButton,
              )}
            >
              {views[v].label}
            </button>
          ))}
        </fieldset>
      }
    >
      <div ref={outer}>
        <div
          className="relative mx-auto max-w-full overflow-hidden rounded-xl border"
          style={{ width: width * fit.scale, height: fit.height }}
        >
          <div
            ref={inner}
            inert
            className="absolute top-0 left-0 origin-top-left select-none"
            style={{ width, transform: `scale(${fit.scale})` }}
          >
            <HeroSlider slides={[slide]} counter={place} />
          </div>
        </div>
      </div>
    </FormSection>
  );
}
