// src/content/solutions.ts
// Long-form copy for /solutions/[group]. Names, items and icons live in config/menus/solutions-menu.ts.

export type SolutionCopy = {
  /** Shown under the page title. */
  summary: string;
  intro: string[];
  /** What the client receives, as short bullets. */
  outcomes: string[];
  /** Core service (content/services.ts) that delivers most of this work. */
  service?: string;
};

export const solutionCopy: Record<string, SolutionCopy> = {
  "electrical-testing": {
    summary:
      "Testing and commissioning of substations, switchgear, protection and batteries, from new installations to annual checks.",
    intro: [
      "New electrical plant has to be proven before it is energised, and existing plant has to keep proving it is safe. We test transformers, switchgear, breakers, protection relays and batteries to the standard your client, insurer or authority specifies.",
      "Our engineers work from your single-line diagram, plan isolations with your team, and hand over results that a reviewer can check line by line.",
    ],
    outcomes: [
      "Commissioning records ready for handover",
      "Every reading reported against its limit",
      "Defects ranked with recommended action",
      "Re-test after repairs to close the record",
    ],
    service: "testing",
  },
  "audits-assessments": {
    summary:
      "Energy, fire-safety, lightning-risk and compliance audits based on logged measurements, not walk-through impressions.",
    intro: [
      "An audit is only as good as the measurements behind it. We log electrical load, power quality, flue gas and environmental conditions on site, then judge them against the standard or the savings target you are working to.",
      "Reports are written for two readers: management, who need the priorities and the cost, and engineers, who need the data to act on.",
    ],
    outcomes: [
      "Logged data behind every finding",
      "Recommendations ranked by risk or payback",
      "Report format accepted by buyers and authorities",
      "Follow-up verification after improvements",
    ],
    service: "energy-audit",
  },
  "cable-testing": {
    summary:
      "Fault location, route tracing and diagnostic testing for LV, MV and HV underground cables.",
    intro: [
      "When an underground cable fails, every hour of digging in the wrong place costs money. We pre-locate the fault with time-domain reflectometry, trace the route, and pinpoint the exact spot before anyone breaks ground.",
      "For cables that are still in service, VLF, tan delta and partial discharge tests show which sections are ageing, so replacement can be planned instead of forced.",
    ],
    outcomes: [
      "Fault pinpointed before excavation",
      "Cable route marked on site",
      "Condition ranking for planned replacement",
      "Withstand test records after jointing or repair",
    ],
    service: "testing",
  },
  "condition-monitoring": {
    summary:
      "Vibration, thermal, oil and power-quality monitoring that finds failing equipment before it stops production.",
    intro: [
      "Most breakdowns announce themselves weeks in advance: a bearing starts to vibrate, a joint runs warm, oil picks up moisture. Condition monitoring measures those early signs on a regular route, so repairs are planned into a shutdown instead of forced by one.",
      "We set up monitoring routes for your critical machines, take readings on a schedule that suits their risk, and report trends rather than single values.",
    ],
    outcomes: [
      "Baseline readings for each critical asset",
      "Trend reports with alarm levels",
      "Early warning with a recommended timescale",
      "Fewer unplanned stoppages",
    ],
    service: "thermography",
  },
  "civil-ndt": {
    summary:
      "Non-destructive testing of concrete, piles, bridges and pavements, plus utility locating before you dig.",
    intro: [
      "Non-destructive testing tells you what is inside a structure without breaking it open. Rebound hammer, ultrasonic pulse velocity, cover meters and ground-penetrating radar show strength, reinforcement and voids, so decisions about repair or loading are based on evidence.",
      "Before excavation, utility locating and geophysical surveys map what is underground, which protects both the work crew and the services they might hit.",
    ],
    outcomes: [
      "Strength and uniformity results by location",
      "Rebar, cover and corrosion mapping",
      "Utility and void maps before excavation",
      "Engineer's report with recommendations",
    ],
  },
  "metal-weld-coating": {
    summary:
      "Ultrasonic, penetrant, hardness and coating inspection for welds, pressure equipment and painted structures.",
    intro: [
      "Welds, pressure parts and coatings fail where they cannot be seen. Ultrasonic and penetrant testing find cracks and lack of fusion; hardness testing confirms heat treatment; coating thickness and adhesion tests confirm a paint system will last.",
      "Inspections are carried out to the acceptance criteria in your specification, and every indication is located, sized and recorded.",
    ],
    outcomes: [
      "Indications located, sized and recorded",
      "Accept or reject against your criteria",
      "Coating thickness and adhesion results",
      "Inspection records for your quality file",
    ],
  },
  "analytical-labs": {
    summary:
      "Equipment, setup and calibration for water, food, oil, chemical, material and environmental testing laboratories.",
    intro: [
      "Setting up a testing laboratory means choosing instruments that match your methods, then proving they measure correctly. We help specify equipment for water, food, oil, chemical, material and environmental labs, install it, and calibrate it before the first sample.",
      "For existing labs, we supply replacements and consumables and keep the instruments on a calibration schedule your accreditation body will accept.",
    ],
    outcomes: [
      "Equipment list matched to your test methods",
      "Installation and operator training",
      "Calibration before first use",
      "Ongoing calibration and service plan",
    ],
    service: "calibration",
  },
  "test-benches": {
    summary:
      "Custom test benches for meters, breakers, valves, sensors and cables, built around your production or repair process.",
    intro: [
      "When the same test is repeated hundreds of times, a dedicated bench saves time and removes operator error. We design benches that combine sources, reference instruments and fixtures, so a technician can test, record and pass or fail a unit in one routine.",
      "Every bench is delivered with its reference instruments calibrated and a procedure your team can follow.",
    ],
    outcomes: [
      "Bench designed around your test procedure",
      "Calibrated reference instruments",
      "Automatic recording of results",
      "Training and documentation for operators",
    ],
    service: "calibration",
  },
  "network-analysis": {
    summary:
      "Copper and fibre certification, spectrum and signal analysis for data, telecom and RF networks.",
    intro: [
      "A network that passes a simple continuity check can still fail under load. Certification tests every link against its category or fibre standard, so installers can prove their work and owners can hold them to it.",
      "For radio and telecom systems, spectrum, signal and antenna analysis find interference and alignment problems that simple tools cannot see.",
    ],
    outcomes: [
      "Certification report for every link",
      "Fibre loss and OTDR traces",
      "Interference and coverage findings",
      "Results in the format your client asks for",
    ],
  },
  healthcare: {
    summary:
      "Medical device testing, HVAC validation and process calibration for hospitals, pharma and life-science facilities.",
    intro: [
      "In healthcare and pharmaceutical manufacturing, measurement is part of patient safety and product quality. Medical devices, cleanrooms, cold stores and process instruments all need evidence that they work as specified.",
      "We test, map and calibrate with documentation built for inspection: as-found values, stated uncertainty and traceability on every record.",
    ],
    outcomes: [
      "Medical device safety and performance records",
      "Temperature and humidity mapping",
      "Cleanroom and HVAC validation data",
      "Calibration records ready for GMP inspection",
    ],
    service: "calibration",
  },
  "lightning-protection": {
    summary:
      "Lightning risk assessment, protection design, ESE system inspection and earthing tests.",
    intro: [
      "Lightning is one of the most frequent natural hazards in Bangladesh, and a protection system is only as good as its earth. We assess risk for your structure, design or review the protection, and test the installation once it is in.",
      "Existing systems are inspected and earth-tested on a schedule, because corroded connections and dried-out electrodes rarely look different from good ones.",
    ],
    outcomes: [
      "Risk assessment for your structure",
      "Protection design or design review",
      "Earth resistance test results",
      "Inspection report with corrective actions",
    ],
    service: "testing",
  },
};
