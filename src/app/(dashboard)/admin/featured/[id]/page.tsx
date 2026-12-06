// src/app/(dashboard)/admin/featured/[id]/page.tsx
import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FeaturedForm } from "@/components/admin/featured-form";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader } from "@/components/admin/ui";
import { getFeaturedForEdit } from "@/lib/admin/featured";
import { cloudinaryConfigured } from "@/lib/images/cloudinary";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Edit slide" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const btn =
  "inline-flex h-9 items-center gap-2 rounded-lg border bg-background px-3 text-sm font-medium hover:bg-muted";

export default function EditSlidePage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <EditSlideView {...props} />
    </Suspense>
  );
}

async function EditSlideView({ params, searchParams }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [slide, sp] = await Promise.all([getFeaturedForEdit(id), searchParams]);
  if (!slide) notFound();

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        back={{ href: "/admin/featured", label: "Home slider" }}
        title={`Slide ${slide.position}: ${slide.product.name}`}
        actions={
          <>
            <Link href={`/admin/products/${slide.product.id}`} className={btn}>
              Edit product
            </Link>
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className={btn}
            >
              <ExternalLink className="size-4" aria-hidden="true" />
              View home page
            </a>
          </>
        }
      />
      {sp.saved === "1" ? (
        <p className="mb-4 rounded-lg border border-emerald-600/20 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          Slide added to the home page{slide.active ? "" : " (hidden)"}.
        </p>
      ) : null}
      <FeaturedForm
        key={slide.id}
        slide={{
          ...slide,
          updatedAt: slide.updatedAt.toISOString(),
        }}
        uploadsEnabled={cloudinaryConfigured()}
      />
    </div>
  );
}
