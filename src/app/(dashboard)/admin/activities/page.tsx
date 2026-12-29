// src/app/(dashboard)/admin/activities/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { FigureBox } from "@/components/admin/shared/lists/figure-cards";
import { ContentLines } from "@/components/admin/website/content-lines";
import { RESOURCES_MENU_LIMIT } from "@/config/menus/resources-menu";
import { listActivities } from "@/lib/admin/website/activities";

export const metadata: Metadata = { title: "Activities" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function ActivitiesAdminPage(props: Props) {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <ActivitiesView {...props} />
    </Suspense>
  );
}

async function ActivitiesView({ searchParams }: Props) {
  const [{ me, rows }, sp] = await Promise.all([
    listActivities(),
    searchParams,
  ]);
  const on = rows.filter((a) => a.status === "PUBLISHED");
  const inMenu = Math.min(on.length, RESOURCES_MENU_LIMIT.activities);
  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Activities</h1>
      <ContentLines
        kind="activities"
        canDelete={me.role === "ADMIN"}
        deleted={sp.deleted === "1"}
        what={on.length === 1 ? "activity" : "activities"}
        lead={
          <FigureBox
            label="In the Resources menu"
            value={inMenu}
            empty={!inMenu}
          >
            {on.length > inMenu
              ? `The first ${inMenu} on the website`
              : `Room for ${RESOURCES_MENU_LIMIT.activities}`}
          </FigureBox>
        }
        rows={rows.map((a) => ({
          id: a.id,
          name: a.title,
          path: `/activities/${a.slug}`,
          published: a.status === "PUBLISHED",
          cover: a.coverImage,
          detail: a.summary,
          words: [a.kind, a.summary],
          category: a.kind || undefined,
          missing: a.gaps.map((g) => g.label),
          amount: a.kind,
        }))}
      />
    </div>
  );
}
