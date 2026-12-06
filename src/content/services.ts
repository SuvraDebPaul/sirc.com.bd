// src/content/services.ts
// Core services: how SIRC delivers work (as opposed to /solutions, which lists what gets tested).
// TODO: confirm turnaround times and the on-site / lab split before launch.
import type { LucideIcon } from "lucide-react";
import {
  CalendarClock,
  Crosshair,
  Gauge,
  Thermometer,
  Zap,
} from "lucide-react";

export type Service = {
  slug: string;
  title: string;
  icon: LucideIcon;
  /** One line for cards and meta descriptions. */
  summary: string;
  overview: string[];
  scope: string[];
  deliverables: string[];
  process: { title: string; body: string }[];
  faqs: { question: string; answer: string }[];
  /** Product-category slugs (catalog-menu.ts) for "Instruments we use". */
  products: string[];
  /** Solution group slugs (solutions-menu.ts) that this service delivers. */
  solutions: string[];
};

export const services: Service[] = [
  {
    slug: "calibration",
    title: "Calibration",
    icon: Crosshair,
    summary:
      "Electrical, temperature and pressure instruments calibrated against traceable references, with as-found and as-left values on every certificate.",
    overview: [
      "Electrical, temperature and pressure instruments calibrated against traceable references, with as-found and as-left values on every certificate.",
      "Work can be carried out on your site, so the plant does not have to be stripped and shipped. Typical turnaround is 5 working days from receipt, and we tell you before you commit if a job will take longer.",
      "Every job leaves with documentation an auditor will accept: what was measured, what it read before adjustment, what it read after, the uncertainty of the measurement, and the reference it was compared against.",
    ],
    scope: [
      "Electrical, temperature, pressure and dimensional disciplines",
      "Single instruments through to a full site fleet",
      "Scheduled and emergency work",
      "On-site or in our laboratory",
    ],
    deliverables: [
      "Certificate with as-found and as-left values",
      "Stated measurement uncertainty",
      "Unbroken traceability to national standards",
      "Adjustment and repair record where applicable",
      "Recall reminder before the certificate lapses",
    ],
    process: [
      {
        title: "Tell us what you have",
        body: "Send a list: make, model, quantity, and when you need it back. We confirm scope and price before anything moves.",
      },
      {
        title: "We schedule around your shutdown",
        body: "Work is planned around your maintenance window rather than ours, so instruments are not away when you need them.",
      },
      {
        title: "Measurement and adjustment",
        body: "Readings are taken against a traceable reference, recorded as-found, adjusted where needed, then recorded again as-left.",
      },
      {
        title: "Certificates and recall",
        body: "Documentation is issued within 5 working days and the next due date goes on our recall list.",
      },
    ],
    faqs: [
      {
        question: "How long will my instrument be away?",
        answer:
          "Typically 5 working days. If a job needs longer, awaiting parts or an adjustment that has to settle, we tell you before we start, not afterwards.",
      },
      {
        question: "What if it fails?",
        answer:
          "You get the as-found data regardless, because that is what tells you whether readings taken since the last certificate can be trusted. We quote separately for repair or replacement.",
      },
      {
        question: "Can you work to our own procedure?",
        answer:
          "Yes. Send it with the enquiry and we confirm whether we can perform to it, and say so plainly if we cannot.",
      },
      {
        question: "Do you remind us when it is due?",
        answer:
          "Yes. We keep the due date and contact you before it lapses, so nothing is found out of calibration during an audit.",
      },
    ],
    products: ["calibration", "electrical", "temperature-meters"],
    solutions: ["healthcare", "test-benches"],
  },
  {
    slug: "testing",
    title: "Electrical testing",
    icon: Zap,
    summary:
      "Insulation, earth resistance, continuity and protection testing on site, with certified reports for compliance and insurance records.",
    overview: [
      "Insulation resistance, earth resistance, continuity and protection testing carried out on your installation, with results reported against the limits that apply to it.",
      "Most testing needs the circuit isolated, so we plan it with your maintenance team around a shutdown, a shift change or a weekend, and tell you in advance exactly what will be switched off and for how long.",
      "Reports are written for the person who has to act on them: every result, the limit it was judged against, and a clear list of what failed and what to do about it.",
    ],
    scope: [
      "Insulation resistance, polarisation index and step-voltage tests",
      "Earth electrode and grid resistance (fall-of-potential and clamp methods)",
      "Continuity, loop impedance and RCD testing",
      "Transformers, switchgear, motors, cables and distribution boards",
    ],
    deliverables: [
      "Test report with every reading and its pass limit",
      "Single-line marked with test points where relevant",
      "Defects ranked by risk, with recommended action",
      "Instrument details and calibration dates used for the test",
      "Re-test of rectified items on request",
    ],
    process: [
      {
        title: "Survey and scope",
        body: "We review your single-line diagram or walk the site, agree what will be tested and the standard it is judged against.",
      },
      {
        title: "Isolation plan",
        body: "Shutdown sequence, permits and timings are agreed with your team before the test day, not on it.",
      },
      {
        title: "Testing on site",
        body: "Calibrated instruments, two-person teams on live-adjacent work, and results recorded as they are taken.",
      },
      {
        title: "Report and follow-up",
        body: "Report within 3 working days, and a re-test once defects are fixed so the record closes cleanly.",
      },
    ],
    faqs: [
      {
        question: "Do you need the plant shut down?",
        answer:
          "For insulation and continuity testing, the circuit under test must be isolated. Earth testing and many protection checks can be done with the plant running. We plan the sequence so downtime is as short as possible.",
      },
      {
        question: "Which standards do you test to?",
        answer:
          "We test to the standard your client, insurer or authority asks for, and state it on the report. If you are not sure which applies, tell us what the report is for and we advise.",
      },
      {
        question: "Can you repair what fails?",
        answer:
          "We report and recommend. Repairs are usually done by your electrical contractor; we can re-test afterwards so the defect is closed on record.",
      },
    ],
    products: [
      "insulation-resistance-battery",
      "electrical",
      "transformer-relay-testing",
    ],
    solutions: ["electrical-testing", "cable-testing"],
  },
  {
    slug: "thermography",
    title: "Thermographic survey",
    icon: Thermometer,
    summary:
      "Infrared survey of switchgear, motors and terminations under representative load, with every anomaly ranked by severity and a recommended timescale.",
    overview: [
      "An infrared survey finds loose joints, overloaded circuits and failing bearings while they are still only warm. Nothing is switched off: the survey is done with the plant running, because a fault only shows under load.",
      "A hot spot on its own is not a finding. Every anomaly we report comes with the load at the time, the temperature rise over a comparable reference, and a severity rating that tells you whether it can wait for the next shutdown.",
      "Repeat surveys use the same routes and reference points, so you can see whether a joint is getting worse or a repair actually worked.",
    ],
    scope: [
      "LV and MV switchgear, panels, busbars and cable terminations",
      "Transformers, motors, drives and bearings",
      "Steam lines, insulation and refractory",
      "Annual or quarterly survey programmes",
    ],
    deliverables: [
      "Thermal and visual image of every anomaly",
      "Load at time of survey and temperature rise over reference",
      "Severity rating with a recommended timescale",
      "Summary table your maintenance team can work from",
      "Comparison with the previous survey on repeat visits",
    ],
    process: [
      {
        title: "Route planning",
        body: "We agree the equipment list and plan a route that sees each item at a representative load.",
      },
      {
        title: "Safe access",
        body: "Panel covers are opened by your authorised staff; our thermographer stays outside the arc-flash boundary.",
      },
      {
        title: "Survey",
        body: "Images, load readings and notes are taken together, so every finding can be defended later.",
      },
      {
        title: "Report",
        body: "A ranked list within 5 working days, with urgent findings called in on the day.",
      },
    ],
    faqs: [
      {
        question: "Does anything need to be switched off?",
        answer:
          "No. The survey only works with equipment running, ideally above 40% of its normal load. We ask for the busiest practical time.",
      },
      {
        question: "How often should we survey?",
        answer:
          "Once a year is a sensible minimum for most plants; critical or heavily loaded switchgear is often surveyed every three or six months.",
      },
      {
        question: "What happens if you find something serious?",
        answer:
          "We tell your site contact immediately, before we leave, so it can be made safe. It is then confirmed in writing in the report.",
      },
    ],
    products: ["temperature-meters"],
    solutions: ["condition-monitoring", "electrical-testing"],
  },
  {
    slug: "energy-audit",
    title: "Energy audit",
    icon: Gauge,
    summary:
      "Logged measurements of where your plant's electricity, steam and compressed air actually go, with savings ranked by payback.",
    overview: [
      "An energy audit starts with measurement, not with the bill. We log power, power quality, compressed air and steam use across a representative week, so every recommendation is based on how your plant actually runs.",
      "The report ranks opportunities by cost and payback, from free fixes such as switching schedules and leak repair, to investments such as variable-speed drives or power-factor correction.",
      "Where you need it for a buyer, lender or authority, we write the audit in the format they ask for.",
    ],
    scope: [
      "Electrical load profiling and power quality",
      "Power factor and harmonic assessment",
      "Compressed air leak and pressure survey",
      "Steam, boiler and thermal insulation checks",
    ],
    deliverables: [
      "Load profiles and logged data for each measured feeder",
      "Energy balance showing where consumption goes",
      "Savings opportunities with estimated cost and payback",
      "Power quality findings with recommended corrections",
      "Executive summary for management",
    ],
    process: [
      {
        title: "Walkthrough and bills",
        body: "We review 12 months of bills and walk the plant to agree what to measure and where.",
      },
      {
        title: "Logging",
        body: "Power and energy loggers are installed for about a week, alongside spot measurements of air, steam and lighting.",
      },
      {
        title: "Analysis",
        body: "Data is turned into an energy balance and a list of measures, each with its cost and payback.",
      },
      {
        title: "Presentation",
        body: "We walk your team through the findings and agree the order to act on them.",
      },
    ],
    faqs: [
      {
        question: "How long does an audit take?",
        answer:
          "Most plants need one to two weeks on site for logging and surveys, and about two weeks for analysis and the report.",
      },
      {
        question: "Will logging disturb production?",
        answer:
          "No. Loggers clamp onto existing cables in the panels; installation is done by your authorised electrician with our engineer.",
      },
    ],
    products: ["power-energy", "hvac-clean-rooms"],
    solutions: ["audits-assessments", "condition-monitoring"],
  },
  {
    slug: "instrument-fleet-amc",
    title: "Instrument fleet management (AMC)",
    icon: CalendarClock,
    summary:
      "Your whole fleet on one calibration schedule, with recall reminders, collection and delivery, and a single annual contract instead of dozens of purchase orders.",
    overview: [
      "An annual maintenance contract puts every instrument on one register and one schedule. We track due dates, collect and return instruments, and keep the certificates in one place for your audits.",
      "Calibration is planned in batches around your production, so you are never left without the meters you need, and nothing is found out of date by an auditor.",
      "One contract and one invoice replaces dozens of small purchase orders through the year.",
    ],
    scope: [
      "Instrument register built from your site, with ID labels",
      "Calibration, repair and replacement under one contract",
      "Collection and delivery, or on-site calibration days",
      "Any make: not just instruments bought from us",
    ],
    deliverables: [
      "Live register of instruments, locations and due dates",
      "Certificates for every instrument, kept for your audits",
      "Reminders before each due date",
      "Annual report of failures and drift trends",
      "One fixed annual price",
    ],
    process: [
      {
        title: "Inventory",
        body: "We list every instrument on site, label it, and record its last calibration.",
      },
      {
        title: "Schedule",
        body: "Due dates are grouped into batches that fit your production calendar.",
      },
      {
        title: "Service",
        body: "Each batch is calibrated on site or collected and returned, with certificates issued per instrument.",
      },
      {
        title: "Review",
        body: "Once a year we review failures and drift and adjust intervals with you.",
      },
    ],
    faqs: [
      {
        question: "How many instruments do we need for a contract?",
        answer:
          "There is no minimum, but contracts usually make sense from about 20 instruments upward.",
      },
      {
        question: "Can new instruments be added during the year?",
        answer:
          "Yes. They are added to the register and priced at the contract rate.",
      },
    ],
    products: ["calibration", "electrical", "temperature-meters"],
    solutions: ["healthcare", "analytical-labs"],
  },
];

export const getService = (slug: string) =>
  services.find((s) => s.slug === slug);

export const serviceHref = (slug: string) => `/services/${slug}`;
