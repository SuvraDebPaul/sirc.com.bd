// tests/sales/again.test.ts
// An order or request sent again because the first got no answer: when the first did arrive,
// the customer gets its number, and nothing is recorded twice.
import { placeOrder } from "@/app/(public)/checkout/actions";
import { orderFields } from "@/app/(public)/checkout/order-state";
import { submitQuote } from "@/app/(public)/request-quote/actions";
import { quoteFields } from "@/app/(public)/request-quote/quote-state";
import { deliveryAreas } from "@/config/commerce";
import { AGAIN, sameLines, sentSince } from "@/lib/forms/again";
import { prisma } from "@/lib/prisma";
import { check, form, is, test } from "../helpers";

const SECOND = 1000;

test(async () => {
  const meter = await prisma.product.findFirstOrThrow({
    where: {
      status: "ACTIVE",
      priceMode: "FIXED",
      price: { gt: 0 },
      stockStatus: "IN_STOCK",
    },
    orderBy: { slug: "asc" },
  });
  const area = deliveryAreas.find((a) => !a.district) ?? deliveryAreas[0];
  const phone = "01799000444";
  const typed = {
    name: "Slow Connection",
    company: "",
    phone,
    email: "",
    district: "Khulna",
    zone: area.id,
    area: "",
    address: "House 1, Road 2, Khulna",
    notes: "Call first",
  };
  is("what was typed comes back", orderFields(form(typed)), typed);

  const order = async (quantity: number, more: Record<string, string> = {}) => {
    const res = await placeOrder(
      { status: "idle" },
      form({
        ...typed,
        items: JSON.stringify([{ slug: meter.slug, quantity }]),
        expectedTotal: String((meter.price ?? 0) * quantity + area.fee),
        ...more,
      }),
    );
    if (res.status !== "success") throw new Error(JSON.stringify(res));
    return res.number;
  };
  const orders = () => prisma.order.count({ where: { name: typed.name } });

  const first = await order(1);
  is(
    "sent again: the number of the first",
    await order(1, { [AGAIN]: String(5 * SECOND) }),
    first,
  );
  is("one order", await orders(), 1);
  check(
    "other quantities: a new order",
    (await order(2, { [AGAIN]: String(5 * SECOND) })) !== first,
  );
  check("the same on purpose, later: a new order", (await order(1)) !== first);
  is("three orders", await orders(), 3);

  // The same was ordered yesterday. Today's never arrived, so it isn't that one
  await prisma.order.updateMany({
    where: { name: typed.name },
    data: { createdAt: new Date(Date.now() - 24 * 60 * 60 * SECOND) },
  });
  const today = await order(1, { [AGAIN]: String(30 * SECOND) });
  check("an older one isn't mistaken for it", today !== first);
  is("four orders", await orders(), 4);

  /* ------------------------------------------------ a request for a quotation */
  const ask = async (more: Record<string, string> = {}) => {
    const res = await submitQuote(
      { status: "idle" },
      form({
        name: typed.name,
        phone,
        preferredContact: "PHONE",
        items: JSON.stringify([{ slug: meter.slug, quantity: 3 }]),
        message: "Need it this month",
        ...more,
      }),
    );
    if (res.status !== "success") throw new Error(JSON.stringify(res));
    return res;
  };
  const asked = await ask();
  is(
    "request sent again: the same answer",
    await ask({ [AGAIN]: String(5 * SECOND) }),
    asked,
  );
  check(
    "another message: a new request",
    (await ask({ [AGAIN]: String(5 * SECOND), message: "And a case" }))
      .reference !== asked.reference,
  );
  const plain = await ask({ items: "", message: "Do you repair meters?" });
  is(
    "without products too",
    await ask({
      items: "",
      message: "Do you repair meters?",
      [AGAIN]: String(5 * SECOND),
    }),
    plain,
  );
  is(
    "three requests",
    await prisma.quoteRequest.count({ where: { name: typed.name } }),
    3,
  );
  const back = quoteFields(form({ name: "A", needsCalibration: "on" }));
  is(
    "its answers come back",
    [back.name, back.needsCalibration, back.preferredContact],
    ["A", "on", "WHATSAPP"],
  );

  /* ----------------------------------------------------------- the small parts */
  is("not a second try", sentSince(form({})), null);
  is("nonsense isn't either", sentSince(form({ [AGAIN]: "x" })), null);
  is("nor something from the future", sentSince(form({ [AGAIN]: "-5" })), null);
  check("at once is one", sentSince(form({ [AGAIN]: "0" })));
  const a = { productId: "a", quantity: 1 };
  const b = { productId: "b", quantity: 2 };
  is("the order of the lines doesn't matter", sameLines([a, b], [b, a]), true);
  is(
    "the quantity does",
    sameLines([a], [{ productId: "a", quantity: 2 }]),
    false,
  );
});
