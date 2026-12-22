// src/app/(public)/quotation/[token]/page.tsx
// The customer's copy of a quotation, from the link in the email or WhatsApp message:
// view it, download the PDF, accept it. Private: not indexed, reachable only by its token.

import {
  CalendarX2,
  CheckCircle2,
  Download,
  FileSignature,
  Phone,
  XCircle,
} from "lucide-react";
import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { type ReactNode, Suspense } from "react";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Container } from "@/components/layout/container";
import { QuotationSheet } from "@/components/quotations/quotation-sheet";
import { logActivity } from "@/lib/admin/activity-log";
import { getCurrentStaff } from "@/lib/auth/session";
import { formatPrice } from "@/lib/catalog/format";
import { prisma } from "@/lib/prisma";
import { formatDay, formatDhakaDay, isExpired } from "@/lib/quotations/dates";
import { loadQuotationDoc } from "@/lib/quotations/document";
import { AcceptForm } from "./accept-form";

export const metadata: Metadata = {
  title: "Your quotation",
  robots: { index: false, follow: false },
};

type Props = { params: Promise<{ token: string }> };

const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;

export default function QuotationLinkPage(props: Props) {
  return (
    <>
      <CatalogHero
        crumbs={[{ label: "Quotation" }]}
        badge={
          <HeroIconBadge>
            <FileSignature />
          </HeroIconBadge>
        }
        eyebrow="Quotation"
        title="Your quotation"
        description="Check the prices and terms, download the PDF, and accept it when you're ready."
      />
      <Container className="py-8 lg:py-12">
        <Suspense
          fallback={
            <div className="h-[36rem] animate-pulse rounded-2xl border bg-muted/40" />
          }
        >
          <QuotationView {...props} />
        </Suspense>
      </Container>
    </>
  );
}

function Notice({
  tone,
  icon,
  title,
  children,
}: {
  tone: "green" | "gray" | "amber";
  icon: ReactNode;
  title: string;
  children?: ReactNode;
}) {
  const tones = {
    green: "border-emerald-600/20 bg-emerald-50 text-emerald-900",
    gray: "border-border bg-muted/50 text-foreground",
    amber: "border-amber-500/30 bg-amber-50 text-amber-900",
  };
  return (
    <div className={`flex gap-3 rounded-2xl border p-4 ${tones[tone]}`}>
      <span className="mt-0.5 shrink-0 [&_svg]:size-5">{icon}</span>
      <div className="text-sm">
        <p className="font-semibold">{title}</p>
        {children ? <div className="mt-1">{children}</div> : null}
      </div>
    </div>
  );
}

async function QuotationView({ params }: Props) {
  const { token } = await params;
  if (!TOKEN.test(token)) notFound();
  // Per-visit page: status and expiry depend on today's date
  await io();
  const [q, staff] = await Promise.all([
    loadQuotationDoc({ publicToken: token }),
    getCurrentStaff(),
  ]);
  // Drafts are only visible to staff checking how it will look
  if (!q || (q.status === "DRAFT" && !staff)) notFound();

  // First time the customer opens it: note it for the sales team (staff views don't count)
  if (!staff && q.status !== "DRAFT") {
    const id = q.id;
    after(async () => {
      const { count } = await prisma.quotation.updateMany({
        where: { id, viewedAt: null },
        data: { viewedAt: new Date() },
      });
      if (count) await logActivity("QUOTATION", id, null, "viewed", "");
    });
  }

  const expired = q.status === "SENT" && isExpired(q.validUntil);
  const open = q.status === "SENT" && !expired;
  const total = formatPrice(q.total);
  const whatsapp = `https://wa.me/${q.seller.whatsapp}?text=${encodeURIComponent(
    `Hello, I have a question about quotation ${q.number}.`,
  )}`;
  const pdf = `/quotation/${token}/pdf`;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <QuotationSheet q={q} linkProducts />

      <aside className="space-y-4 lg:sticky lg:top-24">
        {q.status === "DRAFT" ? (
          <Notice tone="amber" icon={<FileSignature />} title="Draft preview">
            Only staff can see this. The customer gets the link once it&apos;s
            sent.
          </Notice>
        ) : q.orderNumber ? (
          <Notice tone="green" icon={<CheckCircle2 />} title="Ordered">
            This quotation is now order{" "}
            <span className="font-mono font-semibold">{q.orderNumber}</span>.
            Track it any time from Track order.
          </Notice>
        ) : q.status === "ACCEPTED" || q.status === "INVOICED" ? (
          <Notice
            tone="green"
            icon={<CheckCircle2 />}
            title="Accepted. Thank you!"
          >
            {q.acceptedAt
              ? `You accepted it on ${formatDhakaDay(q.acceptedAt)}. `
              : ""}
            Our team will call you to arrange delivery.
          </Notice>
        ) : q.status === "DECLINED" ? (
          <Notice tone="gray" icon={<XCircle />} title="Closed">
            This quotation is no longer open. Contact us if you&apos;d like a
            new one.
          </Notice>
        ) : expired ? (
          <Notice tone="amber" icon={<CalendarX2 />} title="Expired">
            The prices were valid until {formatDay(q.validUntil)}. Message us
            and we&apos;ll send you an updated quotation.
          </Notice>
        ) : null}

        <div className="space-y-4 rounded-2xl border bg-background p-5 shadow-xs">
          <div>
            <p className="text-sm text-muted-foreground">Total</p>
            <p className="font-heading text-3xl font-semibold tabular-nums">
              {total}
            </p>
            <p className="text-xs text-muted-foreground">
              Valid until {formatDay(q.validUntil)}
            </p>
          </div>
          {open ? <AcceptForm token={token} total={total} /> : null}
          <div className="grid gap-2 border-t pt-4">
            <a
              href={`${pdf}?download=1`}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border bg-background px-4 text-sm font-medium hover:bg-muted/60"
            >
              <Download className="size-4" aria-hidden="true" />
              Download PDF
            </a>
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border bg-background px-4 text-sm font-medium hover:bg-muted/60"
            >
              <WhatsAppIcon className="size-4 text-[#25D366]" />
              Ask a question
            </a>
            <a
              href={`tel:${q.seller.phone.replace(/[^\d+]/g, "")}`}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border bg-background px-4 text-sm font-medium hover:bg-muted/60"
            >
              <Phone className="size-4" aria-hidden="true" />
              Call {q.seller.phone}
            </a>
          </div>
        </div>
      </aside>
    </div>
  );
}
