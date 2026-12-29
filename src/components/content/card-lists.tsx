import { solutionIcon } from "@/config/category-icons";
import { activityHref } from "@/lib/content/activities";
import { serviceHref } from "@/lib/content/services";
import { cn } from "@/lib/utils";
import { LinkCard } from "./parts";

export const ServiceCards = ({
  services,
  className,
}: {
  services: {
    slug: string;
    icon: string | null;
    coverImage: string | null;
    title: string;
    summary: string;
  }[];
  /** How many beside each other. */
  className: string;
}) => (
  <ul className={cn("grid gap-5 sm:grid-cols-2", className)}>
    {services.map((s) => (
      <li key={s.slug}>
        <LinkCard
          href={serviceHref(s.slug)}
          icon={solutionIcon(s.icon)}
          cover={s.coverImage}
          title={s.title}
          text={s.summary}
        />
      </li>
    ))}
  </ul>
);

export const ActivityCards = ({
  activities,
  className,
}: {
  activities: {
    slug: string;
    kind: string;
    coverImage: string | null;
    title: string;
    summary: string;
  }[];
  className?: string;
}) => (
  <ul className={cn("grid gap-5 sm:grid-cols-2", className)}>
    {activities.map((a) => (
      <li key={a.slug}>
        <LinkCard
          href={activityHref(a.slug)}
          cover={a.coverImage}
          eyebrow={a.kind || undefined}
          title={a.title}
          text={a.summary}
        />
      </li>
    ))}
  </ul>
);
