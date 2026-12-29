// src/components/layout/header/active-mark.tsx
// The red line under the menu-bar entry whose section the visitor is in. On its own because
// it reads the URL: some pages only know theirs per request, so render it inside <Suspense>.
"use client";

import { usePathname } from "next/navigation";

export function ActiveMark({
  sections,
  className,
}: {
  /** First parts of the addresses in this section: "blog" covers /blog and /blog/... */
  sections: readonly string[];
  className: string;
}) {
  const section = usePathname().split("/")[1];
  return sections.includes(section) ? (
    <span data-current className={className}>
      <span className="sr-only">(current section)</span>
    </span>
  ) : null;
}
