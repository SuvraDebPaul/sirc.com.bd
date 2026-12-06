// src/content/legal.ts
// Privacy, terms and returns. Written to match how the site actually works (see the forms,
// basket and order code). TODO: have these reviewed before launch, and replace every value
// marked "placeholder" with your real policy.
import type { Block } from "./blocks";

export type LegalDoc = {
  slug: string;
  title: string;
  summary: string;
  /** YYYY-MM-DD */
  updated: string;
  blocks: Block[];
};

const RETURN_DAYS = 3; // placeholder: days to report a problem after delivery
const REFUND_DAYS = 7; // placeholder: working days to refund
const QUOTE_VALID_DAYS = 30; // placeholder: quotation validity

export const legalDocs: LegalDoc[] = [
  {
    slug: "privacy",
    title: "Privacy policy",
    summary:
      "What we collect when you use this site, why, and how to ask us to delete it.",
    updated: "2026-12-06",
    blocks: [
      {
        type: "p",
        text: "This policy explains what information SIRC Engineering collects through this website and how we use it. We collect only what we need to answer your requests and deliver your orders, and we do not sell personal information.",
      },
      { type: "h2", text: "What we collect" },
      {
        type: "ul",
        items: [
          "Quotation and contact requests: your name, mobile number, and optionally your company, email and city, plus the products, quantities and message you send.",
          "Orders: your name, mobile number, delivery address and district, optionally your company and email, and the products you ordered.",
          "Spam protection: when you submit a form we keep a one-way code made from your IP address and the date. It cannot be turned back into your IP address and is used only to limit repeated submissions.",
        ],
      },
      { type: "h2", text: "What stays on your device" },
      {
        type: "p",
        text: "Your basket and quote list are saved in your own browser (local storage) so they survive a page reload. They are not sent to us until you place an order or send a request. We do not use advertising or tracking cookies.",
      },
      { type: "h2", text: "How we use it" },
      {
        type: "ul",
        items: [
          "To reply to your request with a quotation, by the channel you choose.",
          "To confirm, deliver and support your order, including warranty and calibration follow-up.",
          "To keep records required for accounting and tax.",
        ],
      },
      { type: "h2", text: "Who we share it with" },
      {
        type: "p",
        text: "We share your name, phone number and address with the courier that delivers your order, and nothing more. Our website and database are hosted by service providers who process data on our behalf. We do not share your details with anyone else unless the law requires it.",
      },
      { type: "h2", text: "How long we keep it" },
      {
        type: "p",
        text: "Order records are kept for as long as accounting law requires. Quotation requests that did not lead to an order are deleted after two years. You can ask us to delete your details sooner where we are not required to keep them.",
      },
      { type: "h2", text: "Your choices" },
      {
        type: "p",
        text: "You can ask to see, correct or delete the information we hold about you by contacting us by phone, WhatsApp or email. We reply within 14 days.",
      },
    ],
  },
  {
    slug: "terms",
    title: "Terms of service",
    summary:
      "The terms that apply when you use this site, request a quotation or place an order.",
    updated: "2026-12-06",
    blocks: [
      {
        type: "p",
        text: "These terms apply to your use of this website and to quotations and orders placed through it. By placing an order you agree to them.",
      },
      { type: "h2", text: "Products and information" },
      {
        type: "p",
        text: "We take care to describe products accurately, but specifications, images and package contents come from manufacturers and can change. Please confirm any value that is critical to your work with our engineers before you order.",
      },
      { type: "h2", text: "Prices and quotations" },
      {
        type: "ul",
        items: [
          "Prices are in Bangladeshi taka (BDT).",
          "Products marked “Price on request” are quoted individually, because the price depends on configuration, accessories and calibration.",
          `Written quotations are valid for ${QUOTE_VALID_DAYS} days unless the quotation says otherwise.`,
          "If a price on the site is clearly wrong, we will contact you before processing the order, and you may cancel it.",
        ],
      },
      { type: "h2", text: "Orders and payment" },
      {
        type: "ul",
        items: [
          "After you place an order we call you to confirm it. An order is accepted only when we confirm it.",
          "Payment is cash on delivery unless agreed otherwise in writing.",
          "We may cancel an order if a product is unavailable or cannot be delivered to your area; you will not be charged.",
        ],
      },
      { type: "h2", text: "Delivery" },
      {
        type: "p",
        text: "Delivery fees and estimated times are shown at checkout. Times are estimates, not guarantees, and may be affected by courier delays, holidays or weather.",
      },
      { type: "h2", text: "Warranty" },
      {
        type: "p",
        text: "Products carry the manufacturer's warranty where one applies. We handle warranty claims with the manufacturer on your behalf. Warranty does not cover damage from misuse, accidents, incorrect connection or unauthorised repair.",
      },
      { type: "h2", text: "Liability" },
      {
        type: "p",
        text: "Our liability for any order is limited to the price paid for it. We are not liable for indirect losses such as lost production or profit. Nothing in these terms limits rights you have under Bangladeshi consumer law.",
      },
      { type: "h2", text: "Governing law" },
      {
        type: "p",
        text: "These terms are governed by the laws of Bangladesh.",
      },
    ],
  },
  {
    slug: "returns",
    title: "Returns & refunds",
    summary: "What to do if an order arrives damaged, wrong or faulty.",
    updated: "2026-12-06",
    blocks: [
      {
        type: "p",
        text: "Please check your order when it arrives, in front of the courier if possible. Most problems are much easier to resolve when they are reported straight away.",
      },
      { type: "h2", text: "Damaged or wrong items" },
      {
        type: "p",
        text: `If a product arrives damaged, is not what you ordered, or is missing parts, tell us within ${RETURN_DAYS} days of delivery by phone or WhatsApp, with photos of the product and packaging. We will replace it or refund you in full, including delivery.`,
      },
      { type: "h2", text: "Faulty products" },
      {
        type: "p",
        text: "If a product develops a fault during its warranty period, contact us. We check it, and repair or replace it under the manufacturer's warranty terms.",
      },
      { type: "h2", text: "Changing your mind" },
      {
        type: "p",
        text: `Unused products in their original, unopened packaging can be returned within ${RETURN_DAYS} days of delivery. Return delivery is paid by you, and the refund is for the product price.`,
      },
      { type: "h2", text: "Items we cannot take back" },
      {
        type: "ul",
        items: [
          "Instruments that have been calibrated or configured to your order",
          "Products ordered specially for you that we do not normally stock",
          "Consumables, such as test leads, probes and fuses, once opened",
          "Products damaged by misuse or incorrect connection",
        ],
      },
      { type: "h2", text: "Refunds" },
      {
        type: "p",
        text: `Once a return is received and checked, refunds are made within ${REFUND_DAYS} working days by bank transfer or mobile banking.`,
      },
    ],
  },
];

export const getLegalDoc = (slug: string) =>
  legalDocs.find((d) => d.slug === slug);
