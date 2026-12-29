// src/app/(dashboard)/admin/legal/page.tsx
import { ExternalLink, Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import {
  LineGap,
  LineGroup,
  ListLine,
  lineAction,
} from "@/components/admin/shared/lists/list-line";
import { ListCard } from "@/components/admin/shared/lists/list-page";
import { policyWords } from "@/components/admin/website/page-words";
import { listPolicies } from "@/lib/admin/website/legal";
import { formatDay } from "@/lib/dates";

export const metadata: Metadata = { title: "Policies" };

export default function PoliciesPage() {
  // The session (admins only) is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <PoliciesView />
    </Suspense>
  );
}

async function PoliciesView() {
  const policies = await listPolicies();
  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Policies</h1>
      <ListCard>
        <div className="@container">
          <LineGroup title="At the bottom of every page of the website">
            {policies.map((p) => {
              const admin = `/admin/legal/${p.slug}`;
              return (
                <ListLine
                  key={p.slug}
                  href={admin}
                  title={p.title}
                  label={p.day ? policyWords.on : policyWords.off}
                  tone={p.day ? "green" : "amber"}
                  detail={p.summary}
                  amount={p.minutes ? `${p.minutes} min read` : null}
                  when={p.day ? `Changed ${formatDay(p.day)}` : null}
                >
                  {p.day ? (
                    <a
                      href={`/${p.slug}`}
                      target="_blank"
                      rel="noopener"
                      className={lineAction}
                      title={policyWords.see}
                      aria-label={`${policyWords.see}: ${p.title}`}
                    >
                      <ExternalLink className="size-4" aria-hidden="true" />
                    </a>
                  ) : (
                    <LineGap />
                  )}
                  <Link
                    href={admin}
                    className={lineAction}
                    title="Edit"
                    aria-label={`Edit ${p.title}`}
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                  </Link>
                </ListLine>
              );
            })}
          </LineGroup>
        </div>
      </ListCard>
    </div>
  );
}
