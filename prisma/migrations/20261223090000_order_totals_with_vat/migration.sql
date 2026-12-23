-- Orders made from quotations carry a discount, VAT, AIT and a round-off. The old rule only
-- knew the website's subtotal + delivery, so it refused them.
ALTER TABLE "orders"
  DROP CONSTRAINT "order_totals_valid",
  ADD CONSTRAINT "order_totals_valid"
  CHECK ("subtotal" >= 0 AND "deliveryFee" >= 0 AND "discount" >= 0
    AND "vatAmount" >= 0 AND "aitAmount" >= 0 AND "total" >= 0
    AND "total" = "subtotal" - "discount" + "deliveryFee" + "vatAmount" + "aitAmount" + "adjustment");
