// src/components/content/topic-link.tsx
// An article's category or tag, linked to its page.
import Link from "next/link";
import { type TopicKind, topicPath } from "@/lib/content/topics";

export function TopicLink({
  kind,
  name,
  className,
}: {
  kind: TopicKind;
  name: string;
  className: string;
}) {
  const href = topicPath(kind, name);
  return href ? (
    // Not fetched ahead: that would make the pages of tags nobody opens
    <Link href={href} prefetch={false} className={className}>
      {name}
    </Link>
  ) : (
    <span className={className}>{name}</span>
  );
}
