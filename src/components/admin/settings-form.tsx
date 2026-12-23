// src/components/admin/settings-form.tsx
// /admin/settings: contact details, company facts, About page content, delivery charges,
// quotation defaults and alerts, and social links in one form. A sticky section menu (with scroll-spy) sits beside the cards and a
// floating save bar tracks unsaved changes.
"use client";

import {
  BadgeCheck,
  BellRing,
  Building2,
  CalendarDays,
  Check,
  Clock,
  Gift,
  Loader2,
  type LucideIcon,
  Mail,
  MapPin,
  MapPinned,
  Phone,
  Receipt,
  Share2,
  Sparkles,
  Truck,
  Undo2,
} from "lucide-react";
import {
  type ComponentType,
  type ReactNode,
  type SVGProps,
  startTransition,
  useActionState,
  useEffect,
  useId,
  useState,
} from "react";
import {
  FacebookIcon,
  InstagramIcon,
  LinkedInIcon,
  XIcon,
  YouTubeIcon,
} from "@/components/icons/social-icons";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { type SocialKey, socialNetworks } from "@/config/site";
import { paymentTermOptions } from "@/lib/admin/labels";
import type { SettingsValues } from "@/lib/admin/settings";
import {
  type SettingsFormState,
  saveSettings,
} from "@/lib/admin/settings-actions";
import { cn } from "@/lib/utils";
import { PairsField } from "./content-fields";
import { LetterheadEditor } from "./letterhead-editor";
import { MoneyAccounts } from "./money-accounts";
import { area, btn, card, input, primary } from "./styles";

type Icon = LucideIcon | ComponentType<SVGProps<SVGSVGElement>>;

const sections = [
  {
    id: "contact",
    label: "Contact",
    hint: "Phone, email, address",
    icon: Phone,
  },
  {
    id: "company",
    label: "Company",
    hint: "Legal name, licence, map",
    icon: Building2,
  },
  {
    id: "about",
    label: "About page",
    hint: "Figures and promises",
    icon: Sparkles,
  },
  {
    id: "delivery",
    label: "Delivery",
    hint: "Fees and free delivery",
    icon: Truck,
  },
  {
    id: "sales",
    label: "Quotations & alerts",
    hint: "Validity, terms, emails",
    icon: BellRing,
  },
  {
    id: "billing",
    label: "Invoices, deliveries & payments",
    hint: "Numbers, terms, accounts",
    icon: Receipt,
  },
  { id: "social", label: "Social links", hint: "Footer icons", icon: Share2 },
] as const satisfies readonly {
  id: string;
  label: string;
  hint: string;
  icon: Icon;
}[];

type SectionId = (typeof sections)[number]["id"];

const socialIcons: Record<SocialKey, Icon> = {
  facebook: FacebookIcon,
  linkedin: LinkedInIcon,
  x: XIcon,
  instagram: InstagramIcon,
  youtube: YouTubeIcon,
};

/* ------------------------------------------------------------------ layout */

function Section({
  id,
  title,
  description,
  children,
}: {
  id: SectionId;
  title: string;
  description: string;
  children: ReactNode;
}) {
  const Icon = sections.find((s) => s.id === id)?.icon ?? Phone;
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn(card, "scroll-mt-24 overflow-hidden")}
    >
      <header className="flex items-start gap-3 border-b bg-muted/20 px-5 py-4 sm:px-6">
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary/15 to-primary/5 text-primary ring-1 ring-primary/15"
        >
          <Icon className="size-5" />
        </span>
        <div className="min-w-0">
          <h2
            id={`${id}-title`}
            className="font-heading text-base font-semibold"
          >
            {title}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
        </div>
      </header>
      <div className="space-y-5 p-5 sm:p-6">{children}</div>
    </section>
  );
}

/** Left-hand menu: highlights the section in view and jumps to it on click. */
function SectionNav({ active }: { active: SectionId }) {
  return (
    <nav aria-label="Settings sections">
      {/* Phones and tablets: a scrolling chip row */}
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden">
        {sections.map((s) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              aria-current={active === s.id ? "location" : undefined}
              className={cn(
                "flex items-center gap-1.5 rounded-full border bg-background px-3 py-1.5 text-sm font-medium whitespace-nowrap text-muted-foreground shadow-xs",
                active === s.id &&
                  "border-primary bg-primary text-primary-foreground",
              )}
            >
              <s.icon className="size-3.5" aria-hidden="true" />
              {s.label}
            </a>
          </li>
        ))}
      </ul>
      {/* Desktop: a sticky card */}
      <ul className={cn(card, "hidden space-y-0.5 p-2 lg:block")}>
        {sections.map((s) => {
          const on = active === s.id;
          return (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                aria-current={on ? "location" : undefined}
                className={cn(
                  "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-muted/60",
                  on && "bg-primary/[0.06] hover:bg-primary/[0.08]",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-y-2 left-0 w-0.5 rounded-full bg-primary transition-opacity",
                    on ? "opacity-100" : "opacity-0",
                  )}
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-lg ring-1 transition-colors",
                    on
                      ? "bg-primary text-primary-foreground ring-primary"
                      : "bg-background text-muted-foreground ring-border group-hover:text-foreground",
                  )}
                >
                  <s.icon className="size-4" />
                </span>
                <span className="min-w-0">
                  <span
                    className={cn(
                      "block text-sm font-medium",
                      on ? "text-primary" : "text-foreground",
                    )}
                  >
                    {s.label}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {s.hint}
                  </span>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Tracks which section is nearest the top of the screen. */
function useActiveSection() {
  const [active, setActive] = useState<SectionId>(sections[0].id);
  useEffect(() => {
    const els = sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => el !== null);
    const seen = new Map<string, boolean>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target.id, e.isIntersecting);
        const first = sections.find((s) => seen.get(s.id));
        if (first) setActive(first.id);
      },
      { rootMargin: "-10% 0px -55% 0px" },
    );
    for (const el of els) observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return active;
}

/* ------------------------------------------------------------------ fields */

function Field({
  id,
  label,
  error,
  hint,
  className,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

/** An input with an icon or short text (e.g. ৳) inside its left edge. */
function Adorned({
  icon: Icon,
  prefix,
  children,
}: {
  icon?: Icon;
  prefix?: string;
  children: ReactNode;
}) {
  return (
    <div className="relative">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 flex w-9 items-center justify-center text-sm font-medium text-muted-foreground"
      >
        {Icon ? <Icon className="size-4" /> : prefix}
      </span>
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------- form */

export function SettingsForm({ values }: { values: SettingsValues }) {
  const uid = useId();
  const id = (name: string) => `${uid}-${name}`;
  const [state, formAction, pending] = useActionState<
    SettingsFormState,
    FormData
  >(saveSettings, {});
  const errors = state.fieldErrors ?? {};
  const active = useActiveSection();

  // Unsaved-changes tracking. Discard remounts the fields so they show the saved values again.
  const [dirty, setDirty] = useState(false);
  const [version, setVersion] = useState(0);
  const [lastState, setLastState] = useState(state);
  if (state !== lastState) {
    setLastState(state);
    if (state.ok) setDirty(false);
  }
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const markDirty = () => setDirty(true);

  const text = (
    name: string,
    label: string,
    defaultValue: string,
    props: React.InputHTMLAttributes<HTMLInputElement> & {
      hint?: ReactNode;
      icon?: Icon;
      prefix?: string;
    } = {},
  ) => {
    const { hint, className, icon, prefix, ...rest } = props;
    const adorned = Boolean(icon || prefix);
    const field = (
      <input
        id={id(name)}
        name={name}
        defaultValue={defaultValue}
        aria-invalid={Boolean(errors[name])}
        className={cn(input, adorned && "pl-9")}
        {...rest}
      />
    );
    return (
      <Field
        id={id(name)}
        label={label}
        error={errors[name]}
        hint={hint}
        className={className}
      >
        {adorned ? (
          <Adorned icon={icon} prefix={prefix}>
            {field}
          </Adorned>
        ) : (
          field
        )}
      </Field>
    );
  };

  const savedAt = values.updatedAt
    ? values.updatedAt.toLocaleString("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Dhaka",
      })
    : null;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start">
      <aside className="min-w-0 space-y-4 lg:sticky lg:top-24">
        <SectionNav active={active} />
        {savedAt ? (
          <p className="hidden rounded-2xl border border-dashed px-4 py-3 text-xs leading-relaxed text-muted-foreground lg:block">
            Last saved {savedAt}
            {values.updatedBy ? (
              <>
                {" "}
                by{" "}
                <span className="font-medium text-foreground">
                  {values.updatedBy}
                </span>
              </>
            ) : null}
            .
          </p>
        ) : null}
      </aside>

      <form
        key={version}
        noValidate
        onChange={markDirty}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          startTransition(() => formAction(data));
        }}
        className="min-w-0 space-y-6"
      >
        <Section
          id="contact"
          title="Contact details"
          description="Shown in the header, footer, contact page, product pages and checkout."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {text("phone", "Phone", values.phone, {
              type: "tel",
              autoComplete: "off",
              icon: Phone,
              hint: "As it should appear, e.g. +880 1335-487308.",
            })}
            {text("whatsapp", "WhatsApp number", values.whatsapp, {
              inputMode: "numeric",
              autoComplete: "off",
              icon: WhatsAppIcon,
              hint: "With the country code, e.g. 8801335487308.",
            })}
            {text("email", "Email", values.email, {
              type: "email",
              autoComplete: "off",
              icon: Mail,
            })}
            {text("hours", "Opening hours", values.hours, {
              maxLength: 80,
              icon: Clock,
              hint: "e.g. Sat–Thu, 9:00–18:00",
            })}
            {text("address", "Address", values.address, {
              maxLength: 160,
              icon: MapPin,
              className: "sm:col-span-2",
            })}
          </div>
        </Section>

        <Section
          id="company"
          title="Company"
          description="Shown on the About and Contact pages, under the policies, in the footer and to search engines. Empty boxes are hidden."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {text(
              "legalName",
              "Registered company name",
              values.company.legalName,
              {
                maxLength: 120,
                autoComplete: "off",
                icon: Building2,
                hint: "Leave empty to use S.I.R.C Engineering.",
              },
            )}
            {text("foundedYear", "Founded", values.company.foundedYear, {
              inputMode: "numeric",
              maxLength: 4,
              autoComplete: "off",
              icon: CalendarDays,
              hint: "A year, e.g. 2015. Shown as “Since” on the About page.",
            })}
            {text(
              "tradeLicence",
              "Trade licence / BIN",
              values.company.tradeLicence,
              { maxLength: 80, autoComplete: "off", icon: BadgeCheck },
            )}
            {text("mapUrl", "Map link", values.company.mapUrl, {
              type: "url",
              placeholder: "https://maps.app.goo.gl/…",
              autoComplete: "off",
              icon: MapPinned,
              hint: "Google Maps link for the address.",
            })}
          </div>
        </Section>

        <Section
          id="about"
          title="About page"
          description="Headline figures and the promise cards on the About page."
        >
          <PairsField
            name="aboutStats"
            legend="Headline figures"
            initial={values.company.stats.map((s) => ({
              title: s.value,
              body: s.label,
            }))}
            titleLabel="Figure, e.g. 500+"
            bodyLabel="What it counts, e.g. Instruments calibrated a year"
            addLabel="Add figure"
            max={6}
            error={errors.aboutStats}
            hint="Shown next to the product and brand counts. Use real numbers only."
            onChange={markDirty}
          />
          <div className="border-t pt-5">
            <PairsField
              name="aboutValues"
              legend="What you can expect from us"
              initial={values.company.values}
              titleLabel="Title"
              bodyLabel="A sentence or two"
              addLabel="Add card"
              max={8}
              error={errors.aboutValues}
              onChange={markDirty}
            />
          </div>
        </Section>

        <Section
          id="delivery"
          title="Delivery"
          description="Charged at checkout. Orders already placed keep the fee they were charged."
        >
          <ul className="grid gap-4 md:grid-cols-3">
            {values.delivery.zones.map((z) => {
              const feeError = errors[`fee_${z.id}`];
              const etaError = errors[`eta_${z.id}`];
              return (
                <li
                  key={z.id}
                  className="space-y-3 rounded-xl border bg-muted/20 p-4"
                >
                  <div className="flex items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className="grid size-8 shrink-0 place-items-center rounded-lg bg-background text-muted-foreground ring-1 ring-border"
                    >
                      <MapPin className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{z.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {z.district
                          ? `${z.district} district only`
                          : "Every other district"}
                      </p>
                    </div>
                  </div>
                  <Field id={id(`fee_${z.id}`)} label="Fee" error={feeError}>
                    <Adorned prefix="৳">
                      <input
                        id={id(`fee_${z.id}`)}
                        name={`fee_${z.id}`}
                        defaultValue={z.fee}
                        inputMode="numeric"
                        aria-invalid={Boolean(feeError)}
                        className={cn(input, "pl-9 tabular-nums")}
                      />
                    </Adorned>
                  </Field>
                  <Field
                    id={id(`eta_${z.id}`)}
                    label="Delivery time"
                    error={etaError}
                  >
                    <Adorned icon={Clock}>
                      <input
                        id={id(`eta_${z.id}`)}
                        name={`eta_${z.id}`}
                        defaultValue={z.eta}
                        maxLength={40}
                        aria-invalid={Boolean(etaError)}
                        className={cn(input, "pl-9")}
                      />
                    </Adorned>
                  </Field>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-col gap-4 rounded-xl border border-emerald-600/20 bg-gradient-to-br from-emerald-50 to-emerald-50/30 p-4 sm:flex-row sm:items-center">
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-600 text-white shadow-sm"
            >
              <Gift className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <label
                htmlFor={id("freeDeliveryFrom")}
                className="block text-sm font-semibold"
              >
                Free delivery from
              </label>
              <p className="text-xs text-muted-foreground">
                Orders at or above this amount ship free. Leave empty to always
                charge delivery.
              </p>
              {errors.freeDeliveryFrom ? (
                <p className="mt-1 text-sm text-destructive">
                  {errors.freeDeliveryFrom}
                </p>
              ) : null}
            </div>
            <div className="sm:w-48">
              <Adorned prefix="৳">
                <input
                  id={id("freeDeliveryFrom")}
                  name="freeDeliveryFrom"
                  defaultValue={
                    values.delivery.freeFrom === null
                      ? ""
                      : String(values.delivery.freeFrom)
                  }
                  inputMode="numeric"
                  placeholder="No free delivery"
                  aria-invalid={Boolean(errors.freeDeliveryFrom)}
                  className={cn(input, "pl-9 tabular-nums")}
                />
              </Adorned>
            </div>
          </div>
        </Section>

        <Section
          id="sales"
          title="Quotations & alerts"
          description="Starting values for new quotations, and who is emailed when something comes in."
        >
          <div
            className={cn(
              "flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm",
              values.mailReady
                ? "border-emerald-600/20 bg-emerald-50/60 text-emerald-900"
                : "border-amber-500/30 bg-amber-50/70 text-amber-900",
            )}
          >
            <Mail className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>
              {values.mailReady ? (
                <>
                  Email sending is set up. Customers get order and quotation
                  emails, and the addresses below get the alerts.
                </>
              ) : (
                <>
                  Email sending isn&apos;t set up yet, so no emails go out. Add
                  the <span className="font-mono text-xs">SMTP_</span> and{" "}
                  <span className="font-mono text-xs">MAIL_FROM</span> settings
                  on the server (see .env.example).
                </>
              )}
            </p>
          </div>
          <Field
            id={id("alertEmails")}
            label="Alert emails"
            error={errors.alertEmails}
            hint="Each address gets an email for every new order, lead and accepted quotation. One per line, up to 10. Leave empty for no alerts."
          >
            <textarea
              id={id("alertEmails")}
              name="alertEmails"
              rows={3}
              defaultValue={values.sales.alertEmails.join("\n")}
              placeholder="sales@sirc.com.bd"
              aria-invalid={Boolean(errors.alertEmails)}
              className={area}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
            <Field
              id={id("reminderEmails")}
              label="Morning to-do email"
              error={errors.reminderEmails}
              hint={
                values.cronReady
                  ? "Each address gets the to-do list between 8 and 9 every morning, when something is waiting. It shows customer names and amounts. Leave empty to switch it off."
                  : "Not running yet: add a CRON_SECRET variable on the server (see .env.example), then publish. Until then an admin can send the list from the To do page."
              }
            >
              <textarea
                id={id("reminderEmails")}
                name="reminderEmails"
                rows={3}
                defaultValue={values.sales.reminderEmails.join("\n")}
                placeholder="sales@sirc.com.bd"
                aria-invalid={Boolean(errors.reminderEmails)}
                className={area}
              />
            </Field>
            {text(
              "reminderDays",
              "Chase after",
              String(values.sales.reminderDays),
              {
                inputMode: "numeric",
                maxLength: 2,
                autoComplete: "off",
                icon: CalendarDays,
                hint: "Days without an answer before a quotation or lead is on the to-do list.",
              },
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {text(
              "quoteValidDays",
              "Quotations valid for",
              String(values.sales.quoteValidDays),
              {
                inputMode: "numeric",
                maxLength: 3,
                autoComplete: "off",
                icon: CalendarDays,
                hint: "Days. Can be changed per quotation.",
              },
            )}
            {text(
              "quoteVatPercent",
              "VAT on new quotations (%)",
              values.sales.quoteVatPercent
                ? String(values.sales.quoteVatPercent)
                : "",
              {
                inputMode: "decimal",
                maxLength: 5,
                autoComplete: "off",
                placeholder: "0",
                hint: "Empty or 0: no VAT line.",
              },
            )}
            {text(
              "quoteAitPercent",
              "AIT on new quotations (%)",
              values.sales.quoteAitPercent
                ? String(values.sales.quoteAitPercent)
                : "",
              {
                inputMode: "decimal",
                maxLength: 5,
                autoComplete: "off",
                placeholder: "0",
                hint: "Empty or 0: no AIT line.",
              },
            )}
          </div>

          <fieldset className="grid gap-5 rounded-xl border p-4">
            <legend className="px-1 text-sm font-semibold">
              Delivery, warranty and payment choices
            </legend>
            <p className="-mt-1 text-sm text-muted-foreground">
              Offered as a list on every quotation, and still editable there.
              The pre-filled one goes on new quotations; leave it empty to start
              blank.
            </p>
            {(
              [
                ["Delivery", "delivery", "Delivery"],
                ["Warranty", "warranty", "Warranty"],
                ["Payment", "payment", "Payment"],
              ] as const
            ).map(([label, key, field]) => {
              const choice = values.sales.quoteChoices[key];
              const listName = `quote${field}Options`;
              const presetName = `quote${field}Default`;
              return (
                <div
                  key={key}
                  className="grid gap-4 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
                >
                  <Field
                    id={id(listName)}
                    label={`${label} choices`}
                    error={errors[listName]}
                    hint="One per line."
                  >
                    <textarea
                      id={id(listName)}
                      name={listName}
                      rows={4}
                      maxLength={3000}
                      defaultValue={choice.options.join("\n")}
                      aria-invalid={Boolean(errors[listName])}
                      className={area}
                    />
                  </Field>
                  <div>
                    {text(presetName, `${label}: pre-filled`, choice.preset, {
                      maxLength: 160,
                      autoComplete: "off",
                      list: id(`${presetName}-list`),
                      placeholder: "Leave empty",
                      hint: "Pick from the choices or type your own.",
                    })}
                    <datalist id={id(`${presetName}-list`)}>
                      {choice.options.map((o) => (
                        <option key={o} value={o} />
                      ))}
                    </datalist>
                  </div>
                </div>
              );
            })}
          </fieldset>

          <fieldset className="grid gap-4 rounded-xl border p-4 sm:grid-cols-3">
            <legend className="px-1 text-sm font-semibold">
              Quotation numbers
            </legend>
            {text("quotePrefix", "Prefix", values.quoteCounter.prefix, {
              maxLength: 12,
              autoComplete: "off",
              hint: "e.g. QT-",
            })}
            {text(
              "quoteNext",
              "Next number",
              String(values.quoteCounter.next),
              {
                inputMode: "numeric",
                maxLength: 9,
                autoComplete: "off",
                hint: "Continue from Zoho: last number + 1.",
              },
            )}
            {text("quoteDigits", "Digits", String(values.quoteCounter.digits), {
              inputMode: "numeric",
              maxLength: 2,
              autoComplete: "off",
              hint: "Zero-padded, e.g. 7 → 0011025.",
            })}
            <p className="text-sm text-muted-foreground sm:col-span-3">
              The next quotation will be{" "}
              <span className="font-mono font-semibold text-foreground">
                {values.quoteCounter.preview}
              </span>
              .
            </p>
          </fieldset>

          <Field
            id={id("quoteNotes")}
            label="Standard customer notes"
            error={errors.quoteNotes}
            hint="Filled in under the totals on new quotations."
          >
            <textarea
              id={id("quoteNotes")}
              name="quoteNotes"
              rows={2}
              maxLength={1500}
              defaultValue={values.sales.quoteNotes}
              aria-invalid={Boolean(errors.quoteNotes)}
              className={area}
            />
          </Field>
          <Field
            id={id("quoteTerms")}
            label="Standard terms & conditions"
            error={errors.quoteTerms}
            hint="Filled in on new quotations; each quotation can change them. A short line ending with “:” prints as a heading."
          >
            <textarea
              id={id("quoteTerms")}
              name="quoteTerms"
              rows={12}
              maxLength={5000}
              defaultValue={values.sales.quoteTerms}
              aria-invalid={Boolean(errors.quoteTerms)}
              className={area}
            />
          </Field>
          <Field
            id={id("quoteClosing")}
            label="Closing line"
            error={errors.quoteClosing}
            hint="Printed under the signature on every quotation. Leave empty for none."
          >
            <textarea
              id={id("quoteClosing")}
              name="quoteClosing"
              rows={2}
              maxLength={600}
              defaultValue={values.sales.quoteClosing}
              aria-invalid={Boolean(errors.quoteClosing)}
              className={area}
            />
          </Field>

          <fieldset className="grid gap-4 rounded-xl border p-4 sm:grid-cols-2">
            <legend className="px-1 text-sm font-semibold">Letterhead</legend>
            <LetterheadEditor url={values.sales.letterheadUrl} />
            <p className="text-sm text-muted-foreground sm:col-span-2">
              Space kept clear of the letterhead’s header and footer, on every
              PDF (quotation, invoice, money receipt, challan). “PDF without
              pad” leaves the letterhead out, for paper that already has it
              printed. Measure your pad’s header and footer.
            </p>
            {text(
              "padTopMm",
              "Blank space at the top (mm)",
              String(values.sales.padTopMm),
              {
                inputMode: "numeric",
                maxLength: 3,
                autoComplete: "off",
              },
            )}
            {text(
              "padBottomMm",
              "Blank space at the bottom (mm)",
              String(values.sales.padBottomMm),
              {
                inputMode: "numeric",
                maxLength: 3,
                autoComplete: "off",
              },
            )}
          </fieldset>
        </Section>

        <Section
          id="billing"
          title="Invoices, purchases & payments"
          description="Numbering, starting values for new invoices, delivery challans, payment modes, expense categories and your money accounts."
        >
          {(
            [
              [
                "invoice",
                "Invoice numbers",
                values.invoiceCounter,
                "Continue from Zoho: last number + 1.",
              ],
              [
                "delivery",
                "Delivery challan numbers",
                values.deliveryCounter,
                "Every delivery against a sales order gets the next one.",
              ],
              [
                "payment",
                "Money receipt numbers",
                values.paymentCounter,
                "Every payment received gets the next one.",
              ],
              [
                "purchase",
                "Purchase order numbers",
                values.purchaseCounter,
                "For orders to your suppliers. Continue from Zoho if you like.",
              ],
              [
                "supplierPayment",
                "Payment voucher numbers",
                values.supplierPaymentCounter,
                "Every payment to a supplier gets the next one.",
              ],
              [
                "expense",
                "Expense numbers",
                values.expenseCounter,
                "Every expense gets the next one.",
              ],
              [
                "creditNote",
                "Credit note numbers",
                values.creditNoteCounter,
                "Every credit note to a customer gets the next one.",
              ],
              [
                "supplierCredit",
                "Supplier credit numbers",
                values.supplierCreditCounter,
                "Our own number for each credit note a supplier gives us.",
              ],
              [
                "refund",
                "Refund numbers",
                values.refundCounter,
                "Every refund to a customer gets the next one.",
              ],
              [
                "supplierRefund",
                "Supplier refund numbers",
                values.supplierRefundCounter,
                "Every refund from a supplier gets the next one.",
              ],
            ] as const
          ).map(([p, title, counter, nextHint]) => (
            <fieldset
              key={p}
              className="grid gap-4 rounded-xl border p-4 sm:grid-cols-3"
            >
              <legend className="px-1 text-sm font-semibold">{title}</legend>
              {text(`${p}Prefix`, "Prefix", counter.prefix, {
                maxLength: 12,
                autoComplete: "off",
              })}
              {text(`${p}Next`, "Next number", String(counter.next), {
                inputMode: "numeric",
                maxLength: 9,
                autoComplete: "off",
                hint: nextHint,
              })}
              {text(`${p}Digits`, "Digits", String(counter.digits), {
                inputMode: "numeric",
                maxLength: 2,
                autoComplete: "off",
                hint: "Zero-padded.",
              })}
              <p className="text-sm text-muted-foreground sm:col-span-3">
                The next one will be{" "}
                <span className="font-mono font-semibold text-foreground">
                  {counter.preview}
                </span>
                .
              </p>
            </fieldset>
          ))}

          <div className="grid gap-4 sm:grid-cols-3">
            <Field
              id={id("invoiceTermDays")}
              label="Payment terms on new invoices"
              error={errors.invoiceTermDays}
              hint="Customers with their own terms use theirs."
            >
              <select
                id={id("invoiceTermDays")}
                name="invoiceTermDays"
                defaultValue={String(values.sales.invoiceTermDays)}
                className={input}
              >
                {paymentTermOptions.map(([d, label]) => (
                  <option key={d} value={d}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field
            id={id("invoiceNotes")}
            label="Customer notes on new invoices"
            error={errors.invoiceNotes}
          >
            <textarea
              id={id("invoiceNotes")}
              name="invoiceNotes"
              rows={2}
              maxLength={1500}
              defaultValue={values.sales.invoiceNotes}
              aria-invalid={Boolean(errors.invoiceNotes)}
              className={area}
            />
          </Field>
          <Field
            id={id("invoiceTerms")}
            label="Terms & conditions on new invoices"
            error={errors.invoiceTerms}
            hint="A short line ending with “:” prints as a heading. Invoices made from a quotation keep the quotation's terms."
          >
            <textarea
              id={id("invoiceTerms")}
              name="invoiceTerms"
              rows={6}
              maxLength={5000}
              defaultValue={values.sales.invoiceTerms}
              aria-invalid={Boolean(errors.invoiceTerms)}
              className={area}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id={id("paymentModes")}
              label="Payment modes"
              error={errors.paymentModes}
              hint="Offered when recording a payment. One per line."
            >
              <textarea
                id={id("paymentModes")}
                name="paymentModes"
                rows={6}
                maxLength={3000}
                defaultValue={values.sales.paymentModes.join("\n")}
                aria-invalid={Boolean(errors.paymentModes)}
                className={area}
              />
            </Field>
            <Field
              id={id("receiptNote")}
              label="Note on money receipts"
              error={errors.receiptNote}
              hint="Printed at the bottom of every money receipt."
            >
              <textarea
                id={id("receiptNote")}
                name="receiptNote"
                rows={6}
                maxLength={600}
                defaultValue={values.sales.receiptNote}
                aria-invalid={Boolean(errors.receiptNote)}
                className={area}
              />
            </Field>
          </div>
          <Field
            id={id("expenseCategories")}
            label="Expense categories"
            error={errors.expenseCategories}
            hint="Offered when recording an expense. One per line. Renaming one here doesn't change expenses already recorded."
          >
            <textarea
              id={id("expenseCategories")}
              name="expenseCategories"
              rows={8}
              maxLength={3000}
              defaultValue={values.sales.expenseCategories.join("\n")}
              aria-invalid={Boolean(errors.expenseCategories)}
              className={area}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id={id("deliveryMethods")}
              label="Delivery methods"
              error={errors.deliveryMethods}
              hint="Offered on delivery challans. One per line."
            >
              <textarea
                id={id("deliveryMethods")}
                name="deliveryMethods"
                rows={5}
                maxLength={3000}
                defaultValue={values.sales.deliveryMethods.join("\n")}
                aria-invalid={Boolean(errors.deliveryMethods)}
                className={area}
              />
            </Field>
            <Field
              id={id("deliveryNote")}
              label="Note on delivery challans"
              error={errors.deliveryNote}
              hint="Printed above the customer's signature."
            >
              <textarea
                id={id("deliveryNote")}
                name="deliveryNote"
                rows={5}
                maxLength={600}
                defaultValue={values.sales.deliveryNote}
                aria-invalid={Boolean(errors.deliveryNote)}
                className={area}
              />
            </Field>
          </div>
          <MoneyAccounts accounts={values.moneyAccounts} />
        </Section>

        <Section
          id="social"
          title="Social links"
          description="Icons in the footer. Leave a box empty to hide that icon."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {socialNetworks.map((n) => (
              <div key={n.key}>
                {text(`social_${n.key}`, n.label, values.social[n.key], {
                  type: "url",
                  placeholder: "https://",
                  autoComplete: "off",
                  icon: socialIcons[n.key],
                })}
              </div>
            ))}
          </div>
        </Section>

        {/* Floating save bar */}
        <div className="sticky bottom-4 z-20">
          <div
            className={cn(
              "flex flex-wrap items-center gap-3 rounded-2xl border bg-background/95 px-4 py-3 shadow-lg ring-1 ring-black/[0.02] backdrop-blur transition-colors sm:px-5",
              dirty && "border-amber-500/40",
            )}
          >
            <div className="mr-auto min-w-0 text-sm">
              {state.error && !pending ? (
                <p role="alert" className="text-destructive">
                  {state.error}
                </p>
              ) : dirty ? (
                <p className="inline-flex items-center gap-2 font-medium text-amber-800">
                  <span className="relative flex size-2">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-amber-500 opacity-60" />
                    <span className="relative inline-flex size-2 rounded-full bg-amber-500" />
                  </span>
                  Unsaved changes
                </p>
              ) : state.ok && !pending ? (
                <output className="inline-flex items-center gap-1.5 text-emerald-700">
                  <Check className="size-4" aria-hidden="true" />
                  Saved. The website shows the new details now.
                </output>
              ) : (
                <p className="text-muted-foreground">
                  {savedAt ? `All changes saved · ${savedAt}` : "Not saved yet"}
                </p>
              )}
            </div>
            {dirty && !pending ? (
              <button
                type="button"
                onClick={() => {
                  setDirty(false);
                  setVersion((v) => v + 1);
                }}
                className={btn}
              >
                <Undo2 className="size-4" aria-hidden="true" />
                Discard
              </button>
            ) : null}
            <button
              type="submit"
              disabled={pending || !dirty}
              className={primary}
            >
              {pending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="size-4" aria-hidden="true" />
              )}
              {pending ? "Saving…" : "Save settings"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
