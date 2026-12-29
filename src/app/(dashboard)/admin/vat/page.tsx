// src/app/(dashboard)/admin/vat/page.tsx
// A month's VAT for the return (Mushak 9.1): what was charged, what was paid on purchases,
// the forms issued and the sales still without one. Admins only.

import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ExcelLink, Notice } from "@/components/admin/accounts/report-parts";
import { VatSettingsForm } from "@/components/admin/accounts/vat-form";
import { VatMonth } from "@/components/admin/accounts/vat-month";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { Panel } from "@/components/admin/shared/page/panel";
import { btn, card, input } from "@/components/admin/shared/styles";
import { getVatSettings, readMonth, vatMonth } from "@/lib/admin/accounts/vat";
import { requireAdmin } from "@/lib/auth/session";
import { dhakaToday } from "@/lib/dates";
import { monthLabel } from "@/lib/reports/period";
import { one } from "@/lib/search-params";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "VAT" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function VatPage(props: Props) {
  // Session and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <VatView {...props} />
    </Suspense>
  );
}

async function VatView({ searchParams }: Props) {
  const sp = await searchParams;
  await requireAdmin();
  const month = readMonth(one(sp.month));
  const [m, settings] = await Promise.all([vatMonth(month), getVatSettings()]);
  const today = dhakaToday();
  const step = (n: number) => {
    const [y, m] = month.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
  };
  const next = step(1);
  const arrow = cn(btn, "w-9 px-0");
  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only print:not-sr-only print:mb-4 print:text-xl print:font-semibold">
        VAT, {monthLabel(month)}
      </h1>
      <div
        className={cn(
          card,
          "mb-5 flex flex-wrap items-center justify-between gap-3 p-3 print:hidden",
        )}
      >
        <div className="flex items-center gap-1.5">
          <Link
            href={`/admin/vat?month=${step(-1)}`}
            aria-label={`${monthLabel(step(-1))}`}
            className={arrow}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </Link>
          <span className="min-w-28 text-center font-heading text-base font-semibold">
            {monthLabel(month)}
          </span>
          {next <= today.slice(0, 7) ? (
            <Link
              href={`/admin/vat?month=${next}`}
              aria-label={monthLabel(next)}
              className={arrow}
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          ) : (
            <span aria-hidden="true" className="w-9" />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <form
            key={month}
            action="/admin/vat"
            className="flex flex-wrap items-center gap-2"
          >
            <input
              type="month"
              name="month"
              aria-label="Month"
              required
              max={today.slice(0, 7)}
              defaultValue={month}
              className={cn(input, "h-9 w-auto")}
            />
            <button type="submit" className={btn}>
              Show
            </button>
          </form>
          <ExcelLink href={`/admin/vat/export?month=${month}`} />
        </div>
      </div>
      {settings.ready ? null : (
        <div className="mb-5 print:hidden">
          <Notice>
            <p>
              <span className="font-semibold">
                Your BIN details are missing.
              </span>{" "}
              <Link href="#details">Fill them in</Link> from your BIN
              certificate before the first form.
            </p>
          </Notice>
        </div>
      )}
      <VatMonth m={m} today={today} />
      <Panel
        id="details"
        title="Your BIN details"
        description="Printed on the VAT forms only, never on the website."
        className="mt-5 print:hidden"
      >
        <VatSettingsForm
          fiscalYear={settings.fiscalYear}
          initial={{
            name: settings.name,
            bin: settings.bin,
            address: settings.address,
            nextInvoice: settings.nextInvoice,
            nextCredit: settings.nextCredit,
          }}
        />
      </Panel>
    </div>
  );
}
