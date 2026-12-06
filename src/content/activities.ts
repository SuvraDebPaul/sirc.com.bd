// src/content/activities.ts
// Field work SIRC carries out, written as "what the job involves".
// TODO: add real jobs (date, site type, photos) as they happen; keep client names only with permission.
import type { Block } from "./blocks";

export type Activity = {
  slug: string;
  title: string;
  /** Short label, e.g. "Field testing". */
  kind: string;
  summary: string;
  blocks: Block[];
  /** Core service (content/services.ts) or solution group link. */
  related: { label: string; href: string };
};

export const activities: Activity[] = [
  {
    slug: "transformer-testing",
    title: "Transformer testing",
    kind: "Field testing",
    summary:
      "Winding resistance, turns ratio, insulation and oil tests that show whether a transformer is fit to stay in service.",
    blocks: [
      {
        type: "p",
        text: "A distribution or power transformer can run for decades, but only if its insulation, windings and oil are checked regularly. A transformer test day gives the asset owner a clear answer: keep it in service, plan a repair, or plan a replacement.",
      },
      { type: "h2", text: "What we test" },
      {
        type: "ul",
        items: [
          "Insulation resistance and polarisation index of each winding",
          "Winding resistance, to find loose connections and tap-changer wear",
          "Turns ratio and vector group, to confirm the windings are healthy",
          "Dielectric strength and moisture of the insulating oil",
        ],
      },
      { type: "h2", text: "How the day runs" },
      {
        type: "p",
        text: "The transformer is isolated and earthed by the site's authorised person before we start. Tests are carried out in a fixed order, from low-voltage checks to the more stressful insulation tests, and each result is compared with nameplate values and earlier records.",
      },
      {
        type: "p",
        text: "The report lists every reading, the limit it was judged against, and a plain recommendation for each finding.",
      },
    ],
    related: { label: "Electrical testing", href: "/services/testing" },
  },
  {
    slug: "earth-ground-testing",
    title: "Earth ground testing",
    kind: "Field testing",
    summary:
      "Measuring earth electrode and grid resistance so fault current and lightning have a safe path to ground.",
    blocks: [
      {
        type: "p",
        text: "An earthing system looks the same on the day it fails as on the day it was installed. Corroded clamps, dry soil and broken conductors are invisible until a fault or lightning strike finds them. Testing is the only way to know.",
      },
      { type: "h2", text: "Methods" },
      {
        type: "ul",
        items: [
          "Fall-of-potential (three- and four-pole) for new or isolated electrodes",
          "Selective and clamp-on methods where the electrode cannot be disconnected",
          "Soil resistivity surveys before a new earthing system is designed",
          "Continuity of bonding conductors and lightning down-conductors",
        ],
      },
      {
        type: "p",
        text: "Results are reported against the design value or the standard that applies to the site, with each electrode identified so failures can be found again.",
      },
    ],
    related: {
      label: "Lightning protection",
      href: "/solutions/lightning-protection",
    },
  },
  {
    slug: "thermal-inspection",
    title: "Thermal inspection",
    kind: "Inspection",
    summary:
      "Infrared surveys of switchgear, motors and terminations under load, with every hot spot ranked by severity.",
    blocks: [
      {
        type: "p",
        text: "Loose joints, overloaded circuits and failing bearings get warm long before they fail. A thermal inspection finds them with the plant running, so repairs can be planned into the next shutdown.",
      },
      { type: "h2", text: "What makes a finding useful" },
      {
        type: "ul",
        items: [
          "The load on the circuit at the time of the image",
          "The temperature rise over a comparable phase or component",
          "A severity rating with a recommended timescale",
          "A visual photo so the electrician finds the right joint",
        ],
      },
      {
        type: "p",
        text: "Urgent findings are reported to the site contact on the day. Everything else is in a ranked report within a week.",
      },
    ],
    related: { label: "Thermographic survey", href: "/services/thermography" },
  },
  {
    slug: "energy-audit",
    title: "Energy audit",
    kind: "Audit",
    summary:
      "A week of logged measurements that shows where a plant's energy goes and what it would cost to save it.",
    blocks: [
      {
        type: "p",
        text: "An energy audit replaces guesswork with data. Power loggers on the main feeders, spot measurements on compressors, boilers and lighting, and a review of a year of bills together build a picture of where the money goes.",
      },
      { type: "h2", text: "Typical findings" },
      {
        type: "ul",
        items: [
          "Compressed air leaks and pressure set higher than needed",
          "Motors running at full speed where a drive would save energy",
          "Low power factor and harmonics raising bills and heating cables",
          "Equipment left running outside production hours",
        ],
      },
      {
        type: "p",
        text: "Each opportunity in the report has an estimated saving, cost and payback, so management can decide what to do first.",
      },
    ],
    related: { label: "Energy audit", href: "/services/energy-audit" },
  },
];

export const getActivity = (slug: string) =>
  activities.find((a) => a.slug === slug);
