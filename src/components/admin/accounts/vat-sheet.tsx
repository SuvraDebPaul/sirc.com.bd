// src/components/admin/accounts/vat-sheet.tsx
// Mushak 6.3 and 6.7 as printed, in NBR's Bangla layout. The browser prints them (A4,
// landscape), because it shapes Bangla letters properly.
import { Noto_Sans_Bengali } from "next/font/google";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { type VatLine, vatNumber } from "@/lib/vat/forms";

// Only these forms use it: fetched when one is opened
const bangla = Noto_Sans_Bengali({
  subsets: ["bengali", "latin"],
  weight: ["400", "600"],
  preload: false,
});

export type VatSheetData = {
  kind: "INVOICE" | "CREDIT";
  serial: number;
  fiscalYear: string;
  /** "23/12/2026" */
  date: string;
  time: string;
  sellerName: string;
  sellerBin: string;
  sellerAddress: string;
  buyerName: string;
  buyerBin: string | null;
  buyerAddress: string | null;
  destination: string | null;
  vehicle: string | null;
  reason: string | null;
  signerName: string;
  signerDesignation: string | null;
  lines: VatLine[];
  value: number;
  vatAmount: number;
  cancelled: boolean;
  against: { number: string; date: string } | null;
};

const two = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const amount = (n: number) => two.format(n);

const Row = ({ label, children }: { label: string; children?: ReactNode }) => (
  <p className="flex gap-1.5">
    <span className="shrink-0">{label}</span>
    <span className="min-w-0 font-semibold break-words">{children}</span>
  </p>
);

const cell = "border border-black px-1.5 py-1 align-top";
const head = cn(cell, "text-center align-middle font-semibold");
const num = cn(cell, "text-right tabular-nums whitespace-nowrap");

/** The buyer's original and, on paper, a second copy to keep. */
export function VatSheet({ f }: { f: VatSheetData }) {
  return (
    <div className="overflow-x-auto print:overflow-visible">
      {/* A named page, so nothing else in the back office prints sideways */}
      <style>
        {
          "@page mushak{size:A4 landscape;margin:10mm}.mushak{page:mushak}@media print{.mushak+.mushak{break-before:page}}"
        }
      </style>
      <Copy f={f} copy="Original: buyer" />
      <div className="mushak hidden print:block">
        <Copy f={f} copy="Second copy: seller" />
      </div>
    </div>
  );
}

function Copy({ f, copy }: { f: VatSheetData; copy: string }) {
  const sale = f.kind === "INVOICE";
  return (
    <article
      lang="bn"
      className={cn(
        bangla.className,
        "mushak relative min-w-[62rem] rounded-2xl border bg-white p-8 text-[12.5px] leading-normal text-black shadow-xs print:min-w-0 print:rounded-none print:border-0 print:p-0 print:text-[11px] print:shadow-none",
      )}
    >
      {f.cancelled ? (
        <p className="pointer-events-none absolute inset-0 z-10 grid place-items-center">
          <span className="-rotate-12 border-4 border-red-600 px-8 py-2 text-5xl font-semibold text-red-600 opacity-60">
            বাতিল
          </span>
        </p>
      ) : null}
      <header className="relative text-center">
        <p className="absolute top-0 left-0 text-[10px]" lang="en">
          {copy}
        </p>
        <p className="absolute top-0 right-0 border border-black px-3 py-1 font-semibold">
          {sale ? "মূসক-৬.৩" : "মূসক-৬.৭"}
        </p>
        <p>গণপ্রজাতন্ত্রী বাংলাদেশ সরকার</p>
        <p>জাতীয় রাজস্ব বোর্ড</p>
        <h2 className="mt-1 text-base font-semibold">
          {sale ? "কর চালানপত্র" : "ক্রেডিট নোট"}
        </h2>
        <p className="text-[11px]">
          {sale
            ? "[বিধি ৪০ এর উপ-বিধি (১) এর দফা (গ) ও দফা (চ) দ্রষ্টব্য]"
            : "[বিধি ৪০ এর উপ-বিধি (১) এর দফা (ছ) দ্রষ্টব্য]"}
        </p>
      </header>
      {sale ? <SaleBody f={f} /> : <CreditBody f={f} />}
    </article>
  );
}

function SaleBody({ f }: { f: VatSheetData }) {
  return (
    <>
      <div className="mx-auto mt-3 w-fit max-w-[75%] space-y-0.5">
        <Row label="নিবন্ধিত ব্যক্তির নাম:">{f.sellerName}</Row>
        <Row label="নিবন্ধিত ব্যক্তির বিআইএন:">{f.sellerBin}</Row>
        <Row label="চালানপত্র ইস্যুর ঠিকানা:">{f.sellerAddress}</Row>
      </div>
      <div className="mt-4 grid grid-cols-[1fr_17rem] gap-8">
        <div className="space-y-0.5">
          <Row label="ক্রেতার নাম:">{f.buyerName}</Row>
          <Row label="ক্রেতার বিআইএন:">{f.buyerBin}</Row>
          <Row label="ক্রেতার ঠিকানা:">{f.buyerAddress}</Row>
          <Row label="সরবরাহের গন্তব্যস্থল:">{f.destination}</Row>
          <Row label="যানবাহনের প্রকৃতি ও নম্বর:">{f.vehicle}</Row>
        </div>
        <div className="space-y-0.5">
          <Row label="চালানপত্র নম্বর:">{vatNumber(f)}</Row>
          <Row label="ইস্যুর তারিখ:">{f.date}</Row>
          <Row label="ইস্যুর সময়:">{f.time}</Row>
        </div>
      </div>
      <table className="mt-4 w-full border-collapse">
        <thead>
          <tr>
            <th className={head}>ক্রমিক</th>
            <th className={cn(head, "w-[27%]")}>
              পণ্য বা সেবার বর্ণনা (প্রযোজ্য ক্ষেত্রে ব্র্যান্ড নামসহ)
            </th>
            <th className={head}>সরবরাহের একক</th>
            <th className={head}>পরিমাণ</th>
            <th className={head}>
              একক মূল্য<sup>১</sup> (টাকায়)
            </th>
            <th className={head}>
              মোট মূল্য<sup>১</sup> (টাকায়)
            </th>
            <th className={head}>সম্পূরক শুল্কের পরিমাণ (টাকায়)</th>
            <th className={head}>মূল্য সংযোজন করের হার/ সুনির্দিষ্ট কর</th>
            <th className={head}>মূল্য সংযোজন কর/ সুনির্দিষ্ট কর এর পরিমাণ (টাকায়)</th>
            <th className={head}>সকল প্রকার শুল্ক ও করসহ মূল্য</th>
          </tr>
        </thead>
        <tbody>
          {f.lines.map((l, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a printed document
            <tr key={i} className="break-inside-avoid">
              <td className={cn(cell, "text-center")}>{i + 1}</td>
              <td className={cell}>{l.name}</td>
              <td className={cn(cell, "text-center")}>{l.unit}</td>
              <td className={num}>{l.quantity}</td>
              <td className={num}>{amount(l.value / (l.quantity || 1))}</td>
              <td className={num}>{amount(l.value)}</td>
              <td className={num}>{amount(0)}</td>
              <td className={cn(num, "text-center")}>{l.rate}%</td>
              <td className={num}>{amount(l.vat)}</td>
              <td className={num}>{amount(l.value + l.vat)}</td>
            </tr>
          ))}
          <tr className="font-semibold">
            <td colSpan={5} className={cn(cell, "text-right")}>
              সর্বমোট
            </td>
            <td className={num}>{amount(f.value)}</td>
            <td className={num}>{amount(0)}</td>
            <td className={cell} />
            <td className={num}>{amount(f.vatAmount)}</td>
            <td className={num}>{amount(f.value + f.vatAmount)}</td>
          </tr>
        </tbody>
      </table>
      <div className="mt-6 grid break-inside-avoid grid-cols-2 gap-8">
        <div className="space-y-1">
          <Row label="প্রতিষ্ঠান কর্তৃপক্ষের দায়িত্বপ্রাপ্ত ব্যক্তির নাম:">
            {f.signerName}
          </Row>
          <Row label="পদবী:">{f.signerDesignation}</Row>
          <p className="pt-6">স্বাক্ষর:</p>
        </div>
        <p>সীল:</p>
      </div>
      <div className="mt-6 text-[10px]">
        <p>
          * উৎসে কর্তনযোগ্য সরবরাহের ক্ষেত্রে ফরমটি সমন্বিত কর চালানপত্র ও উৎসে কর কর্তন
          সনদপত্র হিসেবে বিবেচিত হইবে এবং উহা উৎসে কর কর্তনযোগ্য সরবরাহের ক্ষেত্রে
          প্রযোজ্য হবে।
        </p>
        <p>
          <sup>১</sup> সকল প্রকার কর ব্যতীত মূল্য
        </p>
      </div>
    </>
  );
}

function CreditBody({ f }: { f: VatSheetData }) {
  const total = f.value + f.vatAmount;
  // The boxes under the table, in the form's own order
  const sums: [ReactNode, number][] = [
    ["মোট মূল্য", total],
    [
      <>
        বাদ কর্তন<sup>২</sup>
      </>,
      0,
    ],
    ["মূসকসহ মূল্য", total],
    ["মূসকের পরিমাণ", f.vatAmount],
    ["সম্পূরক শুল্কের পরিমাণ", 0],
    [
      <>
        মোট কর<sup>৩</sup>
      </>,
      f.vatAmount,
    ],
  ];
  return (
    <>
      <div className="mt-4 grid grid-cols-2 gap-8">
        <div className="space-y-0.5">
          <p className="font-semibold">ফেরত প্রদানকারী ব্যক্তির-</p>
          <Row label="নাম:">{f.buyerName}</Row>
          <Row label="বিআইএন:">{f.buyerBin}</Row>
          <Row label="মূল চালান নম্বর:">{f.against?.number}</Row>
          <Row label="মূল চালান ইস্যুর তারিখ:">{f.against?.date}</Row>
        </div>
        <div className="space-y-0.5">
          <p className="font-semibold">ফেরত গ্রহণকারী ব্যক্তির-</p>
          <Row label="নাম:">{f.sellerName}</Row>
          <Row label="বিআইএন:">{f.sellerBin}</Row>
          <Row label="ক্রেডিট নোট নম্বর:">{vatNumber(f)}</Row>
          <Row label="ইস্যুর তারিখ:">{f.date}</Row>
          <Row label="ইস্যুর সময়:">{f.time}</Row>
        </div>
      </div>
      <table className="mt-4 w-full border-collapse">
        <thead>
          <tr>
            <th className={head}>ক্রমিক নং</th>
            <th className={cn(head, "w-[42%]")}>ফেরতপ্রাপ্ত সরবরাহের বিবরণ</th>
            <th className={head}>সরবরাহের একক</th>
            <th className={head}>পরিমাণ</th>
            <th className={head}>
              একক মূল্য<sup>১</sup> (টাকায়)
            </th>
            <th className={head}>মোট মূল্য (টাকায়)</th>
          </tr>
        </thead>
        <tbody>
          {f.lines.map((l, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a printed document
            <tr key={i} className="break-inside-avoid">
              <td className={cn(cell, "text-center")}>{i + 1}</td>
              <td className={cell}>{l.name}</td>
              <td className={cn(cell, "text-center")}>{l.unit}</td>
              <td className={num}>{l.quantity || "-"}</td>
              <td className={num}>
                {l.quantity ? amount((l.value + l.vat) / l.quantity) : "-"}
              </td>
              <td className={num}>{amount(l.value + l.vat)}</td>
            </tr>
          ))}
          {sums.map(([label, n], i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list
            <tr key={i} className="break-inside-avoid">
              <td colSpan={5} className={cn(cell, "text-right")}>
                {label}
              </td>
              <td className={num}>{amount(n)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-4 border border-black px-2 py-1.5">
        <Row label="ফেরতের কারণ:">{f.reason}</Row>
      </div>
      <p className="mt-14">দায়িত্বপ্রাপ্ত ব্যক্তির স্বাক্ষর</p>
      <p>{[f.signerName, f.signerDesignation].filter(Boolean).join(", ")}</p>
      <div className="mt-4 text-[10px]">
        <p>
          <sup>১</sup> প্রতি একক পণ্য/সেবার মূসক ও সম্পূরক শুল্কসহ মূল্য।
        </p>
        <p>
          <sup>২</sup> ফেরত প্রদানের জন্য কোনো ধরনের কর্তন থাকিলে উহার পরিমাণ।
        </p>
        <p>
          <sup>৩</sup> মূসক ও সম্পূরক শুল্কের যোগফল।
        </p>
      </div>
    </>
  );
}
