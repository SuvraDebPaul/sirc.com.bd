// src/components/content/blocks/block-link.tsx
// Something to press in a block. In the editor it only looks like it: pressing selects the block.
import Link from "next/link";
import type { ReactNode } from "react";

export function BlockLink({
  href,
  still,
  className,
  children,
}: {
  href: string;
  /** In the editor. */
  still?: boolean;
  className?: string;
  children: ReactNode;
}) {
  if (still) return <span className={className}>{children}</span>;
  return href.startsWith("/") ? (
    <Link href={href} prefetch={false} className={className}>
      {children}
    </Link>
  ) : (
    <a
      href={href}
      className={className}
      {...(/^https?:/i.test(href)
        ? { target: "_blank", rel: "noopener noreferrer" }
        : {})}
    >
      {children}
    </a>
  );
}
