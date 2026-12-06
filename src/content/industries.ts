// src/content/industries.ts
// Long-form copy for /industries/[slug]. Names, icons, product and solution links live in
// config/menus/industries-menu.ts. The first six are adapted from the original SIRC site.

export type IndustryCopy = {
  summary: string;
  intro: string[];
  needs: { title: string; body: string }[];
  /** Core services (content/services.ts). */
  services: string[];
};

export const industryCopy: Record<string, IndustryCopy> = {
  "power-utilities": {
    summary:
      "Substations, transformers and finding the fault before it finds you.",
    intro: [
      "In generation and distribution, the cost of a wrong reading is measured in outage hours. The instruments here are diagnostic rather than indicative: they exist to find the fault that has not yet caused a failure.",
      "Most of this work happens on live or recently isolated plant, which is why the certificate and the competence behind it matter as much as the instrument.",
    ],
    needs: [
      {
        title: "Insulation and cable diagnostics",
        body: "Polarisation index, dielectric discharge and step-voltage testing on cables, motors and transformer windings.",
      },
      {
        title: "Earthing systems",
        body: "Four-wire earth resistance testing on substation grids and lightning protection.",
      },
      {
        title: "Power quality",
        body: "Harmonics, imbalance and transient capture where sensitive loads are misbehaving for reasons nobody can see.",
      },
      {
        title: "Predictive thermography",
        body: "Surveys under representative load, ranked by severity, so shutdown work is planned rather than reactive.",
      },
    ],
    services: ["testing", "thermography", "calibration"],
  },
  "textile-rmg": {
    summary:
      "Buyer audits, boiler safety and the electrical load behind every shift.",
    intro: [
      "Ready-made garments is the sector where measurement is most often audited by somebody other than the regulator. International buyers send their own inspectors, and those inspectors ask for calibration certificates by name.",
      "The instruments that matter here are rarely exotic. They are the meters checking that a boiler gauge reads true, that a dyeing bath is at the temperature the recipe assumes, and that the switchboard feeding four hundred machines is not running hot.",
    ],
    needs: [
      {
        title: "Buyer and compliance audits",
        body: "Certificates with as-found values, stated uncertainty and traceability: the three things an auditor checks and the three most commonly missing.",
      },
      {
        title: "Boiler and steam safety",
        body: "Pressure gauges and temperature instruments verified against a reference, not against each other.",
      },
      {
        title: "Electrical load and safety",
        body: "Insulation resistance, earth continuity and thermographic surveys of the distribution feeding production floors.",
      },
      {
        title: "Process consistency",
        body: "Temperature and humidity logging through dyeing, drying and finishing, so a failed batch can be explained.",
      },
    ],
    services: ["calibration", "thermography", "energy-audit"],
  },
  "healthcare-pharma": {
    summary:
      "GMP documentation, cold chain, and measurements that must survive inspection.",
    intro: [
      "Pharmaceutical manufacturing is the most documentation-heavy sector we serve. Under GMP the measurement is not finished when the reading is taken; it is finished when the reading can be defended, years later, by somebody who was not there.",
      "That makes as-found data non-negotiable. If an instrument is found out of tolerance, the question is never about the instrument; it is about every batch released on its readings since the last certificate.",
    ],
    needs: [
      {
        title: "GMP-grade documentation",
        body: "Certificates that record as-found and as-left values, so a reverse traceability assessment is possible rather than guesswork.",
      },
      {
        title: "Cold chain and storage",
        body: "Temperature and humidity mapping for stores, cold rooms and stability chambers, with logged evidence over time.",
      },
      {
        title: "Cleanroom and utilities",
        body: "Differential pressure, airflow and particle-relevant measurement across controlled environments.",
      },
      {
        title: "Scheduled recalibration",
        body: "Fixed intervals with recall before the due date, because an expired certificate found during an inspection is a finding on its own.",
      },
    ],
    services: ["calibration", "instrument-fleet-amc", "testing"],
  },
  "oil-gas": {
    summary:
      "Pressure, gas detection and loop calibration where the margin for error is zero.",
    intro: [
      "Process plant is where instrumentation is least forgiving. A pressure transmitter reading two percent high is invisible on a screen and consequential in a vessel, and a gas detector that has drifted is worse than no detector because it is trusted.",
      "Work here is scheduled around turnarounds, which is why we plan around your shutdown window rather than our own.",
    ],
    needs: [
      {
        title: "Loop and transmitter calibration",
        body: "Pressure and temperature loops calibrated end to end, on site where the instrument cannot leave the process.",
      },
      {
        title: "Gas detection",
        body: "Bump testing and calibration of portable and fixed detectors against certified span gas.",
      },
      {
        title: "Asset integrity",
        body: "Ultrasonic wall thickness measurement on vessels and pipework for corrosion monitoring.",
      },
      {
        title: "Shutdown scheduling",
        body: "Fleet calibration planned into the turnaround so instruments are not away when the plant is down.",
      },
    ],
    services: ["calibration", "instrument-fleet-amc", "thermography"],
  },
  manufacturing: {
    summary:
      "Keeping lines running: motors, drives, compressed air and the meters maintenance teams rely on.",
    intro: [
      "In a factory, most measurement belongs to the maintenance team. Clamp meters, insulation testers and thermal cameras are used every day to decide whether a motor can run another shift or a panel needs attention.",
      "The value is in catching problems early: a bearing that is starting to vibrate, a drive that is distorting the supply, a compressed air leak that costs more each month than the repair.",
    ],
    needs: [
      {
        title: "Motor and drive health",
        body: "Insulation, vibration and power-quality checks on motors and variable-speed drives before they fail.",
      },
      {
        title: "Energy and compressed air",
        body: "Load logging and leak surveys that turn into a list of savings with payback.",
      },
      {
        title: "Thermal surveys",
        body: "Switchgear, MCCs and bearings surveyed under load on a regular route.",
      },
      {
        title: "Quality control instruments",
        body: "Gauges, thermometers and testers on the line calibrated to the tolerance of the product they check.",
      },
    ],
    services: ["thermography", "energy-audit", "calibration"],
  },
  construction: {
    summary:
      "Site testing, handover documentation and the measurements a client signs against.",
    intro: [
      "On a construction project, measurement is what turns work into a handover. Earthing tested, insulation verified, levels set: each one becomes a document somebody signs, and the certificate outlives everyone on site.",
      "Instruments here take a beating, which changes the calibration conversation: the right interval for a meter living in a site vehicle is not the right interval for one on a bench.",
    ],
    needs: [
      {
        title: "Electrical installation testing",
        body: "Insulation resistance, continuity and earth loop testing to support installation certificates.",
      },
      {
        title: "Concrete and structure",
        body: "Rebound hammer, ultrasonic pulse velocity and rebar scanning for strength and cover checks.",
      },
      {
        title: "Site safety",
        body: "Gas detection for confined-space entry and utility locating before excavation.",
      },
      {
        title: "Handover documentation",
        body: "Certified results packaged for the client's own file, not just for yours.",
      },
    ],
    services: ["testing", "calibration"],
  },
  "food-beverage": {
    summary:
      "HACCP temperature control and the evidence behind every critical limit.",
    intro: [
      "Food safety systems are built on critical limits, and a critical limit is only as good as the instrument checking it. Under HACCP the monitoring device at a critical control point has to be calibrated, and the calibration has to be recorded.",
      "The instruments are usually simple. The discipline around them is not, which is where most non-conformances actually come from.",
    ],
    needs: [
      {
        title: "CCP monitoring",
        body: "Probe thermometers and loggers calibrated to a known uncertainty, so a critical limit means something.",
      },
      {
        title: "Cold chain",
        body: "Temperature mapping and logging through chillers, freezers and transport.",
      },
      {
        title: "Process temperature",
        body: "Cooking, pasteurising and holding temperatures verified against a traceable reference.",
      },
      {
        title: "Audit readiness",
        body: "Certificates and recall dates kept current, so an unannounced audit is uneventful.",
      },
    ],
    services: ["calibration", "instrument-fleet-amc", "testing"],
  },
  "metrology-labs": {
    summary:
      "Reference standards, calibrators and the uncertainty budgets behind accredited results.",
    intro: [
      "A testing or calibration laboratory sells confidence in a number. That confidence rests on reference standards that are themselves calibrated, environmental conditions that are controlled, and uncertainty budgets that hold up to an assessor.",
      "We supply calibrators and reference instruments, and help labs keep their own standards traceable without long periods out of service.",
    ],
    needs: [
      {
        title: "Reference standards",
        body: "Multifunction, pressure and temperature calibrators matched to the ranges and uncertainties you claim.",
      },
      {
        title: "Traceability",
        body: "Calibration of your working standards with the data you need for your uncertainty budget.",
      },
      {
        title: "Environmental control",
        body: "Temperature and humidity logging that proves lab conditions during every calibration.",
      },
      {
        title: "Accreditation support",
        body: "Equipment records and calibration schedules organised the way assessors expect to see them.",
      },
    ],
    services: ["calibration", "instrument-fleet-amc"],
  },
  "research-education": {
    summary:
      "Teaching labs and research equipment that students can use and results can rely on.",
    intro: [
      "Universities, polytechnics and research institutes need instruments that are robust enough for students and accurate enough for published work. Often the same lab has to do both.",
      "We help departments choose equipment within their budget, set up teaching and research labs, and keep instruments calibrated so experiments are repeatable from one year to the next.",
    ],
    needs: [
      {
        title: "Lab setup",
        body: "Equipment lists for electrical, electronics, materials and environmental labs, matched to the syllabus.",
      },
      {
        title: "Research instruments",
        body: "Data acquisition, power analysis and thermal imaging for project and thesis work.",
      },
      {
        title: "Calibration",
        body: "Periodic calibration so results from different years and groups can be compared.",
      },
      {
        title: "Training",
        body: "Hands-on sessions for staff and technicians on new equipment.",
      },
    ],
    services: ["calibration", "instrument-fleet-amc"],
  },
  transportation: {
    summary:
      "Batteries, traction power and inspection for rail, ports, aviation and fleets.",
    intro: [
      "Transport infrastructure runs on stored energy and long cables: battery banks for signalling and backup, traction supplies, and cabling that runs for kilometres. Faults are hard to reach and expensive to leave.",
      "Our work here is mostly diagnostic: testing batteries before they are needed, locating cable faults quickly, and inspecting rail, welds and structures without taking them out of service.",
    ],
    needs: [
      {
        title: "Battery systems",
        body: "Impedance and capacity testing for signalling, UPS and backup battery banks.",
      },
      {
        title: "Cable faults",
        body: "Fault location and route tracing on long feeder and signalling cables.",
      },
      {
        title: "Track and weld inspection",
        body: "Ultrasonic testing of rails and welds to find defects before they grow.",
      },
      {
        title: "Workshop instruments",
        body: "Calibration of the meters and gauges used in depots and maintenance workshops.",
      },
    ],
    services: ["testing", "calibration", "thermography"],
  },
  agriculture: {
    summary:
      "Soil, water, storage and the instruments behind modern farming and livestock.",
    intro: [
      "Farming and livestock increasingly depend on measurement: soil moisture and pH before planting, water quality for fish and poultry, temperature and humidity in storage and hatcheries.",
      "The instruments are often used outdoors by non-specialists, so we focus on rugged, simple meters and on showing teams how to use and check them.",
    ],
    needs: [
      {
        title: "Soil and water",
        body: "pH, conductivity, moisture and dissolved-oxygen meters for fields, ponds and hatcheries.",
      },
      {
        title: "Storage conditions",
        body: "Temperature and humidity logging in warehouses, cold stores and hatcheries.",
      },
      {
        title: "Feed and grain",
        body: "Moisture meters that help prevent spoilage in storage.",
      },
      {
        title: "Power on site",
        body: "Electrical testing for pumps, irrigation and farm installations.",
      },
    ],
    services: ["calibration", "testing"],
  },
  firefighting: {
    summary:
      "Thermal cameras, gas detection and rescue tools for fire services and industrial response teams.",
    intro: [
      "For fire and rescue crews, measurement is about seeing through smoke, finding people and knowing when air is safe. Thermal cameras, gas detectors and rescue tools have to work first time, every time.",
      "We supply equipment for fire services and industrial emergency teams, and keep detectors calibrated so their alarms can be trusted.",
    ],
    needs: [
      {
        title: "Thermal imaging",
        body: "Firefighting thermal cameras for search, hotspot detection and overhaul.",
      },
      {
        title: "Gas detection",
        body: "Portable multi-gas detectors, bump-tested and calibrated against certified gas.",
      },
      {
        title: "Fire risk inspection",
        body: "Thermographic surveys that find electrical hot spots before they start a fire.",
      },
      {
        title: "Training",
        body: "Hands-on sessions so crews know their equipment before they need it.",
      },
    ],
    services: ["thermography", "calibration"],
  },
};
