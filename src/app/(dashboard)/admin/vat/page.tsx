// src/app/(dashboard)/admin/vat/page.tsx
// A month's VAT for the return (Mushak 9.1): what was charged, what was paid on purchases,
// the forms issued and the sales still without one. Admins only.
import { Download, Landmark } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { btn, input } from "@/components/admin/styles";
import { PageHeader, Panel } from "@/components/admin/ui";
import { VatSettingsForm } from "@/components/admin/vat-form";
import { VatMonth } from "@/components/admin/vat-month";
import { getVatSettings, readMonth, vatMonth } from "@/lib/admin/vat";
import { requireAdmin } from "@/lib/auth/session";
import { dhakaToday } from "@/lib/quotations/dates";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "VAT" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function VatPage(props: Props) {
  // Session and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <VatView {...props} />
    </Suspense>
  );
}

async function VatView({ searchParams }: Props) {
  const sp = await searchParams;
  await requireAdmin();
  const month = readMonth(one(sp.month));
  const [m, settings] = await Promise.all([vatMonth(month), getVatSettings()]);
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/vat"
        title="VAT"
        description="Each month's figures for your VAT return (Mushak 9.1)."
        actions={
          // A plain link: it downloads a file, it isn't a page to prefetch
          <a
            href={`/admin/vat/export?month=${month}`}
            download
            className={cn(btn, "print:hidden")}
          >
            <Download className="size-4" aria-hidden="true" />
            Download for Excel
          </a>
        }
      />
      <form
        key={month}
        action="/admin/vat"
        className="mb-6 flex flex-wrap items-center gap-2 print:hidden"
      >
        <input
          type="month"
          name="month"
          aria-label="Month"
          required
          max={dhakaToday().slice(0, 7)}
          defaultValue={month}
          className={cn(input, "h-9 w-auto")}
        />
        <button type="submit" className={btn}>
          Show
        </button>
      </form>
      <VatMonth m={m} />
      <Panel
        id="details"
        title="Your BIN details"
        description="Printed on the VAT forms only, never on the website."
        icon={Landmark}
        className="mt-6 print:hidden"
      >
        {settings.ready ? null : (
          <p className="mb-4 text-sm text-amber-800">
            Fill these in from your BIN certificate before the first form.
          </p>
        )}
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
