// src/components/admin/settings/settings-form.tsx
// /admin/settings: a menu on the left and one part at a time beside it. All parts are one
// form, so changes in several of them are saved together; the bar at the bottom appears when
// something has changed. The parts themselves are in settings-parts.tsx.
"use client";

import { Check } from "lucide-react";
import { Tabs } from "radix-ui";
import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import {
  AboutPart,
  BusinessPart,
  DeliveryPart,
} from "@/components/admin/settings/parts/business";
import {
  EmailsPart,
  LetterheadPart,
  MoneyPart,
  NumbersPart,
} from "@/components/admin/settings/parts/documents";
import type { PartProps } from "@/components/admin/settings/parts/part";
import {
  InvoicesPart,
  QuotationsPart,
  WarrantyPart,
} from "@/components/admin/settings/parts/sales";
import { BusyIcon } from "@/components/admin/shared/busy-icon";
import { useLeaveWarning } from "@/components/admin/shared/forms/record-form";
import { btn, card, input, primary } from "@/components/admin/shared/styles";
import type { SettingsValues } from "@/lib/admin/settings/settings";
import {
  type SettingsFormState,
  saveSettings,
} from "@/lib/admin/settings/settings-actions";
import { answered } from "@/lib/forms/answered";
import { cn } from "@/lib/utils";

const groups = [
  {
    title: "Your business",
    parts: [
      {
        id: "business",
        label: "Business details",
        hint: "Phone, address, company, social links",
        Part: BusinessPart,
      },
      {
        id: "about",
        label: "About page",
        hint: "Figures and promises",
        Part: AboutPart,
      },
      {
        id: "delivery",
        label: "Delivery charges",
        hint: "What checkout adds to an order",
        Part: DeliveryPart,
      },
    ],
  },
  {
    title: "Documents",
    parts: [
      {
        id: "quotations",
        label: "Quotations",
        hint: "Validity, VAT, choices, terms",
        Part: QuotationsPart,
      },
      {
        id: "invoices",
        label: "Invoices & deliveries",
        hint: "Payment terms and notes",
        Part: InvoicesPart,
      },
      {
        id: "warranty",
        label: "Warranty & repairs",
        hint: "Periods, terms, repair receipt",
        Part: WarrantyPart,
      },
      {
        id: "letterhead",
        label: "Letterhead",
        hint: "The pad behind every PDF",
        Part: LetterheadPart,
      },
      {
        id: "numbers",
        label: "Document numbers",
        hint: "What the next one is called",
        Part: NumbersPart,
      },
    ],
  },
  {
    title: "Office",
    parts: [
      {
        id: "money",
        label: "Money & expenses",
        hint: "Accounts and categories",
        Part: MoneyPart,
      },
      {
        id: "emails",
        label: "Emails & reminders",
        hint: "Who is emailed, and when",
        Part: EmailsPart,
      },
    ],
  },
] satisfies {
  title: string;
  parts: {
    id: string;
    label: string;
    hint: string;
    Part: (props: PartProps) => React.ReactNode;
  }[];
}[];

const parts = groups.flatMap((g) => g.parts);
const labelOf = (id: string) => parts.find((p) => p.id === id)?.label ?? id;

export function SettingsForm({ values }: { values: SettingsValues }) {
  const uid = useId();
  const form = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState<
    SettingsFormState,
    FormData
  >(answered(saveSettings), {});

  // Links such as /admin/settings#emails open that part
  const [at, setAt] = useState(parts[0].id);
  useEffect(() => {
    const read = () => {
      const id = window.location.hash.slice(1);
      if (parts.some((p) => p.id === id)) setAt(id);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const open = (id: string) => {
    setAt(id);
    window.history.replaceState(null, "", `#${id}`);
    window.scrollTo({ top: 0 });
  };

  // Which parts have changes. Discard remounts the fields, so they show the saved values.
  const [changed, setChanged] = useState<string[]>([]);
  const [wrong, setWrong] = useState<string[]>([]);
  const [version, setVersion] = useState(0);
  const [settled, setSettled] = useState<SettingsFormState>(state);
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    setWrong([]);
    if (state.ok) setChanged([]);
  }
  const dirty = changed.length > 0;
  useLeaveWarning(dirty && !pending);
  const mark = (id: string) => {
    setChanged((c) => (c.includes(id) ? c : [...c, id]));
    // "Saved" goes once something changes again
    if (state.ok) setSettled(state);
  };
  const shown = state === settled ? {} : state;
  const errors = shown.fieldErrors ?? {};

  // After a failed save: open the part with the first box to fix, and mark the others
  useEffect(() => {
    if (!state.fieldErrors) return;
    const boxes = [
      ...(form.current?.querySelectorAll<HTMLElement>(
        "[aria-invalid=true], [data-invalid]",
      ) ?? []),
    ];
    const partOf = (el: HTMLElement) =>
      el.closest<HTMLElement>("[data-part]")?.dataset.part ?? "";
    setWrong([...new Set(boxes.map(partOf))]);
    const [first] = boxes;
    if (!first) return;
    setAt(partOf(first));
    requestAnimationFrame(() => {
      first.scrollIntoView({ block: "center" });
      (first.matches("input, select, textarea")
        ? first
        : first.querySelector<HTMLElement>("input, select, textarea")
      )?.focus({ preventScroll: true });
    });
  }, [state]);

  const savedAt = values.updatedAt?.toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dhaka",
  });

  return (
    <Tabs.Root
      value={at}
      onValueChange={open}
      orientation="vertical"
      className="grid items-start gap-5 lg:grid-cols-[16.5rem_minmax(0,1fr)]"
    >
      <aside className="min-w-0 lg:sticky lg:top-23">
        {/* Phones: one box to pick the part */}
        <div className={cn(card, "p-3 lg:hidden")}>
          <label htmlFor={`${uid}-part`} className="sr-only">
            Part of the settings
          </label>
          <select
            id={`${uid}-part`}
            value={at}
            onChange={(e) => open(e.target.value)}
            className={cn(input, "font-semibold")}
          >
            {groups.map((g) => (
              <optgroup key={g.title} label={g.title}>
                {g.parts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                    {wrong.includes(p.id)
                      ? " (to fix)"
                      : changed.includes(p.id)
                        ? " (changed)"
                        : ""}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <Tabs.List
          aria-label="Parts of the settings"
          className={cn(card, "p-2 max-lg:hidden")}
        >
          {groups.map((g) => (
            <div key={g.title} role="presentation" className="not-first:mt-2">
              <p
                aria-hidden="true"
                className="px-3 pt-2 pb-1 text-xs font-medium text-muted-foreground"
              >
                {g.title}
              </p>
              {g.parts.map((p) => (
                <Tabs.Trigger
                  key={p.id}
                  value={p.id}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left outline-none transition-colors hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset data-[state=active]:bg-primary/[0.08] data-[state=active]:text-primary"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{p.label}</span>
                    <span className="block text-xs text-muted-foreground">
                      {p.hint}
                    </span>
                  </span>
                  {wrong.includes(p.id) ? (
                    <span className="size-2 shrink-0 rounded-full bg-red-600">
                      <span className="sr-only">Something to fix</span>
                    </span>
                  ) : changed.includes(p.id) ? (
                    <span className="size-2 shrink-0 rounded-full bg-amber-500">
                      <span className="sr-only">Changed, not saved yet</span>
                    </span>
                  ) : null}
                </Tabs.Trigger>
              ))}
            </div>
          ))}
        </Tabs.List>
        {savedAt ? (
          <p className="px-5 pt-3 text-xs text-muted-foreground max-lg:hidden">
            Last saved {savedAt}
            {values.updatedBy ? ` by ${values.updatedBy}` : ""}
          </p>
        ) : null}
      </aside>

      <form
        ref={form}
        key={version}
        noValidate
        onChange={(e) => {
          const part = (e.target as HTMLElement).closest<HTMLElement>(
            "[data-part]",
          )?.dataset.part;
          if (part) mark(part);
        }}
        onSubmit={(e) => {
          e.preventDefault();
          if (pending || !dirty) return;
          const data = new FormData(e.currentTarget);
          startTransition(() => formAction(data));
        }}
        className="min-w-0"
      >
        {parts.map(({ id, Part }) => (
          // Parts that aren't open stay on the page, so their values are sent too
          <Tabs.Content
            key={id}
            value={id}
            forceMount
            data-part={id}
            className="space-y-5 outline-none data-[state=inactive]:hidden"
          >
            <Part
              values={values}
              errors={errors}
              saved={shown.savedAt ?? ""}
              onChange={() => mark(id)}
            />
          </Tabs.Content>
        ))}

        {dirty || pending || shown.error || shown.ok ? (
          <div className="sticky bottom-3 z-20 mt-5">
            <div
              className={cn(
                "flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-2xl border bg-background/95 px-4 py-3 shadow-lg backdrop-blur",
                dirty && "border-amber-500/40",
              )}
            >
              <div className="min-w-0 flex-1 basis-40 text-sm">
                {shown.error && !pending ? (
                  <p role="alert" className="text-destructive">
                    {shown.error}
                  </p>
                ) : dirty ? (
                  <>
                    <p className="font-semibold">Not saved yet</p>
                    <p className="text-xs text-muted-foreground">
                      {changed.map(labelOf).join(", ")}
                    </p>
                  </>
                ) : (
                  <output className="flex items-center gap-1.5 font-medium text-emerald-700">
                    <Check className="size-4" aria-hidden="true" />
                    Saved
                  </output>
                )}
              </div>
              {dirty && !pending ? (
                <button
                  type="button"
                  onClick={() => {
                    setChanged([]);
                    setWrong([]);
                    setSettled(state);
                    setVersion((v) => v + 1);
                  }}
                  className={cn(btn, "h-10")}
                >
                  Discard
                </button>
              ) : null}
              {dirty || pending ? (
                <button type="submit" disabled={pending} className={primary}>
                  <BusyIcon busy={pending} />
                  {pending ? "Saving…" : "Save changes"}
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </form>
    </Tabs.Root>
  );
}
