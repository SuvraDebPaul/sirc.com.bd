// src/app/(dashboard)/admin/leads/new/page.tsx
// Log a quote request that came in by phone, WhatsApp, email, a visit… (?customer= to
// start from a customer on file).

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { LeadForm } from "@/components/admin/sales/lead-form";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { leadFormOptions, leadFormValues } from "@/lib/admin/sales/leads";
import { one } from "@/lib/search-params";

export const metadata: Metadata = { title: "New lead" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function NewLeadPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <NewLeadView {...props} />
    </Suspense>
  );
}

async function NewLeadView({ searchParams }: Props) {
  const sp = await searchParams;
  const customer = one(sp.customer);
  const [initial, options] = await Promise.all([
    leadFormValues({ customer }),
    leadFormOptions(),
  ]);
  if (!initial) notFound();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        section="/admin/leads"
        back={
          customer
            ? { href: `/admin/customers/${customer}`, label: "Customer" }
            : { href: "/admin/leads", label: "Leads" }
        }
        title="New lead"
        description="An enquiry that came in by phone, WhatsApp, email, a visit or a referral."
      />
      <LeadForm initial={initial} options={options} />
    </div>
  );
}
