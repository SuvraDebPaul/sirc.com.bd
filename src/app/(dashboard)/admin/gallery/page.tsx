// src/app/(dashboard)/admin/gallery/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { FigureBox } from "@/components/admin/shared/lists/figure-cards";
import { ContentLines } from "@/components/admin/website/content-lines";
import { listAlbums } from "@/lib/admin/website/gallery";
import { plural } from "@/lib/catalog/format";

export const metadata: Metadata = { title: "Gallery" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function GalleryAdminPage(props: Props) {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <GalleryView {...props} />
    </Suspense>
  );
}

async function GalleryView({ searchParams }: Props) {
  const [{ me, rows }, sp] = await Promise.all([listAlbums(), searchParams]);
  const on = rows.filter((a) => a.status === "PUBLISHED");
  const photos = on.flatMap((a) => a.photos);
  const bare = photos.filter((p) => !p.caption).length;
  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Gallery</h1>
      <ContentLines
        kind="gallery"
        canDelete={me.role === "ADMIN"}
        deleted={sp.deleted === "1"}
        what={on.length === 1 ? "album" : "albums"}
        lead={
          <FigureBox
            label="Photos on the website"
            value={photos.length}
            empty={!photos.length}
          >
            {bare
              ? `${bare} without a caption`
              : photos.length
                ? "All with a caption"
                : "The Gallery page is still empty"}
          </FigureBox>
        }
        rows={rows.map((a) => ({
          id: a.id,
          name: a.title,
          path: `/gallery#${a.slug}`,
          published: a.status === "PUBLISHED",
          cover: a.photos[0]?.url ?? null,
          detail: a.summary,
          words: [a.summary, ...a.photos.map((p) => p.caption)],
          missing: a.gaps.map((g) => g.label),
          amount: plural(a.photos.length, "photo"),
        }))}
      />
    </div>
  );
}
