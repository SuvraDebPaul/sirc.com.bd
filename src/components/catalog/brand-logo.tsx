// src/components/catalog/brand-logo.tsx
// A brand's logo, or its initials when there's no logo (or the logo can't be loaded).
// Logos uploaded to Cloudinary are resized by Cloudinary; pasted links are used as-is.
"use client";

import Image from "next/image";
import { useState } from "react";
import { cloudinaryLoader, isCloudinaryUrl } from "@/lib/images/cloudinary-url";
import { cn } from "@/lib/utils";

const initials = (name: string) =>
  name
    .replace(/[^A-Za-z0-9]/g, "")
    .slice(0, 2)
    .toUpperCase();

/**
 * Fills its box: give it a size with className (e.g. "size-14"). The logo is centred
 * and never cropped; without one the box shows the brand's initials.
 */
export function BrandLogo({
  name,
  logo,
  sizes = "64px",
  className,
  imageClassName,
  initialsClassName,
}: {
  name: string;
  logo: string | null | undefined;
  /** How wide the logo is drawn, so Cloudinary sends a small enough copy. */
  sizes?: string;
  className?: string;
  /** Changes the space around the logo or its position. */
  imageClassName?: string;
  initialsClassName?: string;
}) {
  const [broken, setBroken] = useState(false);
  const show = Boolean(logo) && !broken;
  return (
    <span
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden",
        className,
      )}
    >
      {show && logo ? (
        <Image
          src={logo}
          alt={`${name} logo`}
          fill
          sizes={sizes}
          {...(isCloudinaryUrl(logo)
            ? { loader: cloudinaryLoader }
            : { unoptimized: true })}
          onError={() => setBroken(true)}
          className={cn("object-contain p-[12%]", imageClassName)}
        />
      ) : (
        <span className={initialsClassName} aria-hidden="true">
          {initials(name)}
        </span>
      )}
    </span>
  );
}

/** Tiny decorative logo next to a brand name; renders nothing without a logo. */
export function BrandLogoMark({
  logo,
  className,
}: {
  logo: string | null | undefined;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);
  if (!logo || broken) return null;
  return (
    <span className={cn("relative inline-block h-4 w-6 shrink-0", className)}>
      <Image
        src={logo}
        alt=""
        fill
        sizes="48px"
        {...(isCloudinaryUrl(logo)
          ? { loader: cloudinaryLoader }
          : { unoptimized: true })}
        onError={() => setBroken(true)}
        className="object-contain"
      />
    </span>
  );
}
