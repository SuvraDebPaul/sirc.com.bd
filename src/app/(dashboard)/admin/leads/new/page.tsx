// src/app/(dashboard)/admin/leads/new/page.tsx
// Log a quote request that came in by phone, WhatsApp, email, a visit… (?customer= to
// start from a customer on file).

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LeadForm } from "@/components/admin/lead-form";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader } from "@/components/admin/ui";
import { leadFormOptions, leadFormValues } from "@/lib/admin/leads";

export const metadata: Metadata = { title: "New lead" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function NewLeadPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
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
    <div className="mx-auto max-w-4xl">
      <PageHeader
        section="/admin/leads"
        back={
          customer
            ? { href: `/admin/customers/${customer}`, label: "Customer" }
            : { href: "/admin/leads", label: "Leads" }
        }
        title="New lead"
        description="An enquiry that came in by phone, WhatsApp, email, a visit or a referral. It follows the same path as website leads: quotation, sales order, delivery, invoice and payment."
      />
      <LeadForm initial={initial} options={options} />
    </div>
  );
}
