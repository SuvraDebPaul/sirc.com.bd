// src/app/(public)/checkout/checkout-view.tsx
"use client";

import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  PackageSearch,
  ShoppingCart,
} from "lucide-react";
import Link from "next/link";
import {
  useActionState,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { EmptyList, ListSkeleton } from "@/components/cart/list-lines";
import { useLiveBasket } from "@/components/cart/use-live-basket";
import { ProductImage } from "@/components/catalog/product-image";
import { Field, FormAlert, inputClass } from "@/components/forms/field";
import { useSiteSettings } from "@/components/site-settings";
import { Button } from "@/components/ui/button";
import { deliveryFeeFor, districts } from "@/config/commerce";
import { whatsappLink } from "@/config/site";
import { clearList, useHydrated } from "@/lib/cart/store";
import { formatPrice } from "@/lib/catalog/format";
import { cn } from "@/lib/utils";
import { placeOrder } from "./actions";
import { initialOrderState, type OrderFields } from "./order-state";

export function CheckoutView() {
  const { contact, delivery } = useSiteSettings();
  const whatsappUrl = (message?: string) =>
    whatsappLink(contact.whatsapp, message);
  const hydrated = useHydrated();
  const basket = useLiveBasket();
  const [state, formAction, pending] = useActionState(
    placeOrder,
    initialOrderState,
  );
  const [district, setDistrict] = useState("");
  const [zone, setZone] = useState("");
  const successRef = useRef<HTMLDivElement>(null);

  // Restore the choices after a failed submit (the form resets itself)
  const restore = useEffectEvent((v: OrderFields) => {
    setDistrict(v.district);
    setZone(v.zone);
  });
  const refreshBasket = useEffectEvent(() => basket.refresh());
  useEffect(() => {
    if (state.status === "error") {
      restore(state.values);
      if (state.code === "basket") refreshBasket();
    }
    if (state.status === "success") {
      clearList("basket");
      successRef.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [state]);

  if (state.status === "success") {
    return (
      <div
        ref={successRef}
        tabIndex={-1}
        className="mx-auto max-w-xl rounded-2xl border bg-card p-6 text-center shadow-sm outline-none sm:p-10"
      >
        <CheckCircle2
          className="mx-auto size-12 text-emerald-600"
          aria-hidden="true"
        />
        <h2 className="mt-4 font-heading text-2xl font-semibold tracking-tight">
          Thank you, your order is placed
        </h2>
        <p className="mt-2 text-muted-foreground">
          We'll call you shortly to confirm it. Pay{" "}
          <strong className="text-foreground">
            {formatPrice(state.total)}
          </strong>{" "}
          in cash on delivery.
        </p>
        <p className="mx-auto mt-6 w-fit rounded-xl border bg-muted/50 px-6 py-3">
          <span className="block text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Order number
          </span>
          <span className="font-heading text-2xl font-bold tracking-wider tabular-nums">
            {state.number}
          </span>
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button asChild className="h-11 rounded-full px-6">
            <Link href={`/track?order=${state.number}`}>
              <PackageSearch /> Track this order
            </Link>
          </Button>
          <Button asChild variant="outline" className="h-11 rounded-full px-6">
            <Link href="/products">Keep browsing</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (!hydrated) return <ListSkeleton />;

  const lines = basket.buyable;
  if (!lines.length) {
    return (
      <EmptyList
        icon={<ShoppingCart />}
        title={
          basket.lines.length
            ? "Nothing in your basket can be ordered online"
            : "Your basket is empty"
        }
        text="Add fixed-price instruments to your basket first. Anything priced on request goes on a quote list instead."
      >
        <Button asChild className="h-11 rounded-full px-6">
          <Link href={basket.lines.length ? "/basket" : "/products#ready"}>
            {basket.lines.length ? "Review basket" : "Shop ready-to-ship"}
          </Link>
        </Button>
      </EmptyList>
    );
  }

  const values: Partial<OrderFields> =
    state.status === "error" ? state.values : {};
  const errors = state.status === "error" ? (state.fieldErrors ?? {}) : {};
  const err = (k: keyof OrderFields) => errors[k]?.[0];

  const zones = delivery.zones.filter(
    (z) => !z.district || z.district === district,
  );
  const fee = zone ? deliveryFeeFor(delivery, zone, basket.subtotal) : null;
  const total = basket.subtotal + (fee ?? 0);
  const ready = basket.verified && fee !== null;

  return (
    <form
      action={formAction}
      noValidate
      className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-10"
    >
      {/* What the customer saw: the server re-prices and compares */}
      <input
        type="hidden"
        name="items"
        value={JSON.stringify(
          lines.map((l) => ({ slug: l.slug, quantity: l.quantity })),
        )}
      />
      <input type="hidden" name="expectedTotal" value={total} />
      <div
        aria-hidden="true"
        className="absolute -left-[9999px] h-0 overflow-hidden"
      >
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="min-w-0 space-y-8">
        {state.status === "error" ? (
          <FormAlert>{state.message}</FormAlert>
        ) : null}

        <fieldset className="space-y-4">
          <legend className="font-heading text-lg font-semibold tracking-tight">
            Contact
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" error={err("name")}>
              {(p) => (
                <input
                  {...p}
                  name="name"
                  autoComplete="name"
                  defaultValue={values.name}
                  className={inputClass}
                />
              )}
            </Field>
            <Field
              label="Mobile number"
              hint="We call this number to confirm the order"
              error={err("phone")}
            >
              {(p) => (
                <input
                  {...p}
                  type="tel"
                  name="phone"
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder="01712-345678"
                  defaultValue={values.phone}
                  className={inputClass}
                />
              )}
            </Field>
            <Field label="Email" optional error={err("email")}>
              {(p) => (
                <input
                  {...p}
                  type="email"
                  name="email"
                  autoComplete="email"
                  defaultValue={values.email}
                  className={inputClass}
                />
              )}
            </Field>
            <Field
              label="Company"
              optional
              hint="Shown on the invoice"
              error={err("company")}
            >
              {(p) => (
                <input
                  {...p}
                  name="company"
                  autoComplete="organization"
                  defaultValue={values.company}
                  className={inputClass}
                />
              )}
            </Field>
          </div>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="font-heading text-lg font-semibold tracking-tight">
            Delivery
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="District" error={err("district")}>
              {(p) => (
                <select
                  {...p}
                  name="district"
                  autoComplete="address-level1"
                  value={district}
                  onChange={(e) => {
                    const d = e.target.value;
                    setDistrict(d);
                    // Pick the only sensible zone, or clear a zone that no longer applies
                    const fits = delivery.zones.filter(
                      (z) => !z.district || z.district === d,
                    );
                    setZone((current) =>
                      fits.length === 1
                        ? fits[0].id
                        : fits.some((z) => z.id === current)
                          ? current
                          : "",
                    );
                  }}
                  className={cn(
                    inputClass,
                    !district && "text-muted-foreground",
                  )}
                >
                  <option value="" disabled>
                    Choose district
                  </option>
                  {districts.map((d) => (
                    <option key={d} value={d} className="text-foreground">
                      {d}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Area / thana" optional error={err("area")}>
              {(p) => (
                <input
                  {...p}
                  name="area"
                  autoComplete="address-level2"
                  placeholder="e.g. Agrabad"
                  defaultValue={values.area}
                  className={inputClass}
                />
              )}
            </Field>
            <Field
              label="Full address"
              error={err("address")}
              className="sm:col-span-2"
            >
              {(p) => (
                <textarea
                  {...p}
                  name="address"
                  rows={2}
                  autoComplete="street-address"
                  placeholder="House, road, building, landmark"
                  defaultValue={values.address}
                  className={cn(inputClass, "h-auto py-2.5")}
                />
              )}
            </Field>
          </div>

          <div role="radiogroup" aria-label="Delivery area">
            <p className="text-sm font-medium">Delivery area</p>
            {district ? (
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {zones.map((z) => {
                  const zFee =
                    deliveryFeeFor(delivery, z.id, basket.subtotal) ?? z.fee;
                  return (
                    <label
                      key={z.id}
                      className="flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm transition-colors has-checked:border-primary has-checked:bg-primary/5 has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
                    >
                      <input
                        type="radio"
                        name="zone"
                        value={z.id}
                        checked={zone === z.id}
                        onChange={() => setZone(z.id)}
                        className="mt-0.5 size-4 accent-primary"
                      />
                      <span className="flex-1">
                        <span className="flex justify-between gap-2 font-medium">
                          {z.label}
                          <span className="tabular-nums">
                            {zFee === 0 ? "Free" : formatPrice(zFee)}
                          </span>
                        </span>
                        <span className="block text-muted-foreground">
                          {z.eta}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <p className="mt-2 rounded-xl border border-dashed p-3.5 text-sm text-muted-foreground">
                Choose your district to see delivery options.
              </p>
            )}
            {err("zone") ? (
              <p className="mt-1.5 text-sm text-destructive">{err("zone")}</p>
            ) : null}
          </div>

          <Field label="Notes for delivery" optional error={err("notes")}>
            {(p) => (
              <textarea
                {...p}
                name="notes"
                rows={2}
                placeholder="Best time to call, gate pass, PO number…"
                defaultValue={values.notes}
                className={cn(inputClass, "h-auto py-2.5")}
              />
            )}
          </Field>
        </fieldset>
      </div>

      {/* ---------------------------------------------------------- summary */}
      <aside className="lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:self-start">
        <div className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-heading text-lg font-semibold">Your order</h2>
            <Link
              href="/basket"
              className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" /> Edit
            </Link>
          </div>
          <ul className="mt-4 space-y-3">
            {lines.map((l) => {
              const price = l.live?.price ?? l.price ?? 0;
              return (
                <li key={l.slug} className="flex items-center gap-3 text-sm">
                  <div className="relative w-12 shrink-0 rounded-lg border bg-background">
                    <ProductImage
                      src={l.image}
                      alt=""
                      categorySlug={l.topSlug}
                      brand={l.brand}
                      sizes="48px"
                      className="aspect-square rounded-lg"
                    />
                    <span className="absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-foreground px-1 text-[11px] font-semibold text-background tabular-nums">
                      {l.quantity}
                    </span>
                  </div>
                  <span className="line-clamp-2 min-w-0 flex-1 leading-snug">
                    {l.name}
                  </span>
                  <span className="shrink-0 font-medium tabular-nums">
                    {formatPrice(price * l.quantity)}
                  </span>
                </li>
              );
            })}
          </ul>
          {basket.lines.length > lines.length ? (
            <p className="mt-3 text-xs text-amber-700 dark:text-amber-400">
              {basket.lines.length - lines.length} item(s) in your basket can't
              be ordered online and aren't included.
            </p>
          ) : null}
          <dl className="mt-5 space-y-2.5 border-t pt-4 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd className="font-medium tabular-nums">
                {formatPrice(basket.subtotal)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Delivery</dt>
              <dd className="font-medium tabular-nums">
                {fee === null
                  ? "Choose area"
                  : fee === 0
                    ? "Free"
                    : formatPrice(fee)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Payment</dt>
              <dd className="font-medium">Cash on delivery</dd>
            </div>
          </dl>
          <div className="mt-4 flex items-baseline justify-between border-t pt-4">
            <span className="font-medium">Total</span>
            <span className="font-heading text-2xl font-semibold tabular-nums">
              {formatPrice(total)}
            </span>
          </div>
          {delivery.freeFrom !== null && fee !== 0 ? (
            <p className="mt-1 text-xs text-muted-foreground">
              Free delivery on orders from {formatPrice(delivery.freeFrom)}.
            </p>
          ) : null}
          <Button
            type="submit"
            disabled={pending || !basket.verified}
            className="mt-5 h-12 w-full rounded-full text-[15px] shadow-md shadow-primary/20"
          >
            {pending ? <Loader2 className="size-4.5! animate-spin" /> : null}
            {pending
              ? "Placing order…"
              : !basket.verified
                ? "Checking prices…"
                : ready
                  ? `Place order · ${formatPrice(total)}`
                  : "Place order"}
          </Button>
          <p className="mt-3 text-center text-xs text-muted-foreground">
            Questions?{" "}
            <a
              href={whatsappUrl(
                "Hello SIRC, I have a question about my order.",
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-foreground hover:text-primary"
            >
              WhatsApp
            </a>{" "}
            or call{" "}
            <a
              href={`tel:${contact.phone}`}
              className="font-medium text-foreground hover:text-primary"
            >
              {contact.phoneDisplay}
            </a>
          </p>
        </div>
      </aside>
    </form>
  );
}
