// src/components/icons/named-icon.tsx
// An icon by its name in config/category-icons.ts, for the parts of the website that run in the
// browser. The drawing comes from one small file (public/images/category-icons.svg, made by
// `pnpm icons:build`), so no page has to carry all the icons in its scripts.
import type { SVGProps } from "react";

export function NamedIcon({
  name,
  strokeWidth = 2,
  ...props
}: Omit<SVGProps<SVGSVGElement>, "name"> & { name: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <use href={`/images/category-icons.svg#${name}`} />
    </svg>
  );
}
