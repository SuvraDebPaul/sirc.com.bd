// src/app/(public)/track/track-form.tsx
"use client";

import { Check, Loader2, Search, X } from "lucide-react";
import {
  Field,
  FormAlert,
  inputClass,
  TextInput,
} from "@/components/forms/field";
import { useSend } from "@/components/forms/use-send";
import { useSiteSettings } from "@/components/providers/site-settings";
import { Button } from "@/components/ui/button";
import { orderStatusLabel } from "@/config/commerce";
import { whatsappLink } from "@/config/site";
import { formatPrice } from "@/lib/catalog/format";
import { cn } from "@/lib/utils";
import { type TrackedOrder, type TrackState, trackOrder } from "./actions";

const initial: TrackState = { status: "idle" };

export function TrackForm({ defaultNumber }: { defaultNumber?: string }) {
  const { contact } = useSiteSettings();
  const whatsappUrl = (message?: string) =>
    whatsappLink(contact.whatsapp, message);
  const [state, formAction, pending] = useSend<TrackState>(
    trackOrder,
    initial,
    (message, data) => ({
      status: "error",
      message,
      number: String(data.get("number") ?? ""),
      phone: String(data.get("phone") ?? ""),
    }),
  );
  const values =
    state.status === "error"
      ? { number: state.number, phone: state.phone }
      : { number: defaultNumber ?? "", phone: "" };

  return (
    <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-[22rem_minmax(0,1fr)]">
      <form
        action={formAction}
        noValidate
        className="space-y-4 rounded-2xl border bg-card p-5 shadow-sm sm:p-6 lg:self-start"
      >
        {state.status === "error" ? (
          <FormAlert>{state.message}</FormAlert>
        ) : null}
        <Field label="Order number">
          {(p) => (
            <input
              {...p}
              name="number"
              placeholder="SO-261206-7KQ4"
              autoCapitalize="characters"
              spellCheck={false}
              defaultValue={values.number}
              key={values.number}
              className={cn(inputClass, "font-mono uppercase")}
            />
          )}
        </Field>
        <TextInput
          label="Mobile number"
          type="tel"
          name="phone"
          inputMode="tel"
          autoComplete="tel"
          placeholder="01712-345678"
          defaultValue={values.phone}
        />
        <Button
          type="submit"
          disabled={pending}
          className="h-11 w-full rounded-full"
        >
          {pending ? <Loader2 className="animate-spin" /> : <Search />}
          {pending ? "Looking up…" : "Track order"}
        </Button>
      </form>

      <div aria-live="polite">
        {state.status === "found" ? (
          <OrderStatus order={state.order} />
        ) : (
          <div className="grid h-full min-h-48 place-items-center rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            <p>
              Lost your order number? WhatsApp us at{" "}
              <a
                href={whatsappUrl("Hello SIRC, I need help finding my order.")}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-foreground hover:text-primary"
              >
                {contact.phoneDisplay}
              </a>{" "}
              with your name and the date you ordered.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

const steps = ["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED"] as const;
const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Dhaka",
});

function OrderStatus({ order }: { order: TrackedOrder }) {
  const cancelled = order.status === "CANCELLED";
  const current = (steps as readonly string[]).indexOf(order.status);

  return (
    <div className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Order
          </p>
          <p className="font-mono text-lg font-semibold">{order.number}</p>
        </div>
        <p className="text-sm text-muted-foreground">
          Placed {dateFmt.format(new Date(order.placedAt))} · {order.district}
        </p>
      </div>

      {cancelled ? (
        <p className="mt-5 flex items-center gap-2 rounded-xl bg-destructive/5 px-4 py-3 text-sm font-medium text-destructive">
          <X className="size-4" aria-hidden="true" /> This order was cancelled.
          Contact us if that's unexpected.
        </p>
      ) : (
        <ol className="mt-6 grid grid-cols-4 gap-1">
          {steps.map((s, i) => {
            const done = i <= current;
            return (
              <li key={s} className="text-center">
                <div className="flex items-center">
                  <span
                    className={cn(
                      "h-0.5 flex-1",
                      i === 0 ? "invisible" : done ? "bg-primary" : "bg-border",
                    )}
                  />
                  <span
                    className={cn(
                      "grid size-8 shrink-0 place-items-center rounded-full border-2 text-xs font-semibold",
                      done
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground",
                    )}
                    aria-hidden="true"
                  >
                    {done ? <Check className="size-4" /> : i + 1}
                  </span>
                  <span
                    className={cn(
                      "h-0.5 flex-1",
                      i === steps.length - 1
                        ? "invisible"
                        : i < current
                          ? "bg-primary"
                          : "bg-border",
                    )}
                  />
                </div>
                <p
                  className={cn(
                    "mt-2 text-xs sm:text-sm",
                    i === current
                      ? "font-semibold text-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  {orderStatusLabel[s]}
                  {i === current ? (
                    <span className="sr-only"> (current status)</span>
                  ) : null}
                </p>
              </li>
            );
          })}
        </ol>
      )}

      <ul className="mt-6 divide-y border-t text-sm">
        {order.items.map((i) => (
          <li key={i.name} className="flex justify-between gap-4 py-2.5">
            <span className="min-w-0">
              {i.name}{" "}
              <span className="text-muted-foreground">× {i.quantity}</span>
            </span>
            <span className="shrink-0 tabular-nums">
              {formatPrice(i.lineTotal)}
            </span>
          </li>
        ))}
        <li className="flex justify-between gap-4 py-2.5 text-muted-foreground">
          <span>Delivery</span>
          <span className="tabular-nums">
            {order.deliveryFee ? formatPrice(order.deliveryFee) : "Free"}
          </span>
        </li>
        <li className="flex justify-between gap-4 py-2.5 font-semibold">
          <span>Total (cash on delivery)</span>
          <span className="tabular-nums">{formatPrice(order.total)}</span>
        </li>
      </ul>
    </div>
  );
}
