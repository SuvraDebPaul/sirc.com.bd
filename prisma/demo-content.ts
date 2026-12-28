// prisma/demo-content.ts
// Names and website text for prisma/seed-demo.ts. Everything here is invented: the companies,
// people and phone numbers aren't real, and the website text is sample text for judging the
// design, not for publishing.

export type DemoCustomer = {
  company: string | null;
  name: string;
  designation?: string;
  district: string;
  area: string;
  address: string;
  term?: number;
  contacts?: [name: string, designation: string, department: string][];
};

export const customers: DemoCustomer[] = [
  {
    company: "Nilkantha Knit Composite Ltd.",
    name: "Tanvir Alam",
    designation: "Manager, Maintenance",
    district: "Gazipur",
    area: "Konabari",
    address: "Plot 14, Konabari Industrial Area",
    term: 30,
    contacts: [
      ["Rumana Haque", "Procurement Officer", "Supply chain"],
      ["Jahid Hasan", "Assistant Engineer", "Utility"],
    ],
  },
  {
    company: "Surjomukhi Spinning Mills Ltd.",
    name: "Mizanur Rahman",
    designation: "DGM, Electrical",
    district: "Narayanganj",
    area: "Rupganj",
    address: "Bhulta Road, Rupganj",
    term: 30,
    contacts: [["Shirin Akter", "Accounts Executive", "Accounts"]],
  },
  {
    company: "Karnaphuli Crescent Steel Ltd.",
    name: "Ashraful Karim",
    designation: "Head of Electrical",
    district: "Chattogram",
    area: "Sitakunda",
    address: "Dhaka Trunk Road, Kumira, Sitakunda",
    term: 45,
    contacts: [
      ["Sajib Barua", "Senior Engineer", "Substation"],
      ["Farzana Yeasmin", "Deputy Manager", "Procurement"],
    ],
  },
  {
    company: "Padmalata Pharmaceuticals Ltd.",
    name: "Nusrat Jahan",
    designation: "Manager, QA Validation",
    district: "Gazipur",
    area: "Tongi",
    address: "BSCIC Industrial Estate, Tongi",
    term: 30,
    contacts: [["Imtiaz Chowdhury", "Engineer", "HVAC"]],
  },
  {
    company: "Shaplapur Power Generation Co.",
    name: "Rezaul Islam",
    designation: "Plant Manager",
    district: "Cumilla",
    area: "Daudkandi",
    address: "Power Station Road, Daudkandi",
    term: 45,
    contacts: [["Mahbub Alam", "Shift Engineer", "Operations"]],
  },
  {
    company: "Bay Lantern Marine Works",
    name: "Kamal Uddin",
    designation: "Workshop In-charge",
    district: "Chattogram",
    area: "Patenga",
    address: "Airport Road, North Patenga",
    term: 15,
  },
  {
    company: "Northfield Cement Industries",
    name: "Shafiqul Bari",
    designation: "Manager, Instrumentation",
    district: "Munshiganj",
    area: "Muktarpur",
    address: "West Muktarpur, Munshiganj Sadar",
    term: 30,
  },
  {
    company: "Dhanshiri Foods & Beverage Ltd.",
    name: "Sabina Yasmin",
    designation: "Executive, Engineering",
    district: "Narsingdi",
    area: "Palash",
    address: "Ghorashal Road, Palash",
    term: 15,
  },
  {
    company: "Dhopkhola Water Works",
    name: "Anwar Hossain",
    designation: "Sub-Divisional Engineer",
    district: "Chattogram",
    area: "Hathazari",
    address: "Madunaghat, Hathazari",
    term: 60,
  },
  {
    company: "Meghbari Medical College Hospital",
    name: "Dr. Farhana Kabir",
    designation: "Head, Biomedical Engineering",
    district: "Dhaka",
    area: "Uttara",
    address: "Sector 11, Uttara",
    term: 30,
    contacts: [["Sohel Rana", "Biomedical Engineer", "Equipment"]],
  },
  {
    company: "Uttaran Polytechnic Institute",
    name: "Prof. Delwar Hossain",
    designation: "Head, Electrical Department",
    district: "Rangpur",
    area: "Modern Mor",
    address: "Station Road, Rangpur Sadar",
    term: 30,
  },
  {
    company: "Orko Electrical Contractors",
    name: "Sumon Dey",
    designation: "Proprietor",
    district: "Dhaka",
    area: "Tejgaon",
    address: "Tejgaon Industrial Area",
    term: 0,
  },
  {
    company: "Kashphul Cables & Conductors Ltd.",
    name: "Monirul Haque",
    designation: "Manager, Test Lab",
    district: "Dhaka",
    area: "Savar",
    address: "Hemayetpur, Savar",
    term: 30,
  },
  {
    company: "Tista Cold Storage & Logistics",
    name: "Abdul Latif",
    designation: "Operations Manager",
    district: "Bogura",
    area: "Shajahanpur",
    address: "Banani, Shajahanpur",
    term: 0,
  },
  {
    company: "Jolshiri Ceramics Ltd.",
    name: "Tahmina Sultana",
    designation: "Deputy Manager, Procurement",
    district: "Habiganj",
    area: "Madhabpur",
    address: "Shahjibazar, Madhabpur",
    term: 30,
  },
  {
    company: "Rupkotha Garments Ltd.",
    name: "Iqbal Mahmud",
    designation: "Compliance Manager",
    district: "Dhaka",
    area: "Ashulia",
    address: "Jamgora, Ashulia",
    term: 15,
    contacts: [["Lubna Rahman", "Merchandiser", "Admin"]],
  },
  {
    company: "Bluefin Port Services",
    name: "Nazmul Huda",
    designation: "Chief Engineer",
    district: "Chattogram",
    area: "Agrabad",
    address: "Commerce College Road, Agrabad",
    term: 30,
  },
  {
    company: "Sundori Seafood Processing Ltd.",
    name: "Parvez Mosharraf",
    designation: "Manager, Utility",
    district: "Khulna",
    area: "Rupsha",
    address: "Rupsha Industrial Area",
    term: 15,
  },
  // Individuals and one-person workshops, mostly ordering on the website
  {
    company: null,
    name: "Rakib Hasan",
    district: "Chattogram",
    area: "GEC Circle",
    address: "House 12, O.R. Nizam Road",
  },
  {
    company: null,
    name: "Sharmin Nahar",
    district: "Dhaka",
    area: "Mirpur",
    address: "Section 10, Mirpur",
  },
  {
    company: "Alor Pathshala Electric Shop",
    name: "Biplob Das",
    district: "Sylhet",
    area: "Zindabazar",
    address: "Zindabazar Main Road",
  },
  {
    company: null,
    name: "Fahim Shahriar",
    district: "Dhaka",
    area: "Mohammadpur",
    address: "Block C, Lalmatia",
  },
  {
    company: null,
    name: "Omar Faruk",
    district: "Cumilla",
    area: "Kandirpar",
    address: "Jhautala, Kandirpar",
  },
  {
    company: "Snigdho Cooling Service",
    name: "Pritom Saha",
    district: "Dhaka",
    area: "Badda",
    address: "Pragati Sarani, Middle Badda",
  },
  {
    company: null,
    name: "Mehedi Hasan",
    district: "Chattogram",
    area: "Halishahar",
    address: "Block B, Halishahar Housing",
  },
  {
    company: null,
    name: "Tasnim Ferdous",
    district: "Rajshahi",
    area: "Shaheb Bazar",
    address: "Shaheb Bazar Zero Point",
  },
];

export const suppliers = {
  harbour: {
    name: "Harbourline Instruments Pte Ltd",
    kind: "IMPORT",
    country: "Singapore",
    currency: "USD",
    contact: ["Ms. Celine Tan", "Export Sales"],
    term: 0,
  },
  kita: {
    name: "Kitanagi Measuring Co., Ltd",
    kind: "IMPORT",
    country: "Japan",
    currency: "JPY",
    contact: ["Mr. Kenji Mori", "Overseas Sales"],
    term: 0,
  },
  linden: {
    name: "Lindenau Messtechnik GmbH",
    kind: "IMPORT",
    country: "Germany",
    currency: "EUR",
    contact: ["Ms. Anna Vogel", "Area Manager"],
    term: 30,
  },
  patiya: {
    name: "Patiya Test & Measure",
    kind: "LOCAL",
    country: "Bangladesh",
    currency: "BDT",
    contact: ["Jamal Uddin", "Sales Manager"],
    term: 30,
  },
  nawab: {
    name: "Nawabganj Instrument House",
    kind: "LOCAL",
    country: "Bangladesh",
    currency: "BDT",
    contact: ["Haji Selim Mia", "Proprietor"],
    term: 15,
  },
  oldtown: {
    name: "Old Town Meter Traders",
    kind: "LOCAL",
    country: "Bangladesh",
    currency: "BDT",
    contact: ["Rafiq Ullah", "Proprietor"],
    term: 0,
  },
} as const;
export type SupplierKey = keyof typeof suppliers;

/* ------------------------------------------------------------- website */

const SAMPLE = "Sample text for judging the design on this computer.";

export const doc = (...paragraphs: string[]) => ({
  type: "doc",
  content: paragraphs.map((p) =>
    p.startsWith("## ")
      ? {
          type: "heading",
          attrs: { level: 2 },
          content: [{ type: "text", text: p.slice(3) }],
        }
      : { type: "paragraph", content: [{ type: "text", text: p }] },
  ),
});

type Industry = {
  slug: string;
  name: string;
  icon: string;
  summary: string;
  needs: [string, string][];
  products: string[];
  solutions: string[];
  services: string[];
  /** The solution whose cover photo it borrows. */
  cover: string;
};

export const industries: Industry[] = [
  {
    slug: "power-utilities",
    name: "Power & utilities",
    icon: "Zap",
    summary:
      "Substation, cable and transformer testing for generation and distribution.",
    needs: [
      ["Insulation health", "Trend insulation resistance before it fails."],
      ["Earthing", "Check earth resistance at substations and towers."],
      ["Hot connections", "Find loose joints with a thermal camera."],
    ],
    products: [
      "insulation-resistance-battery",
      "transformer-relay-testing",
      "power-energy",
    ],
    solutions: ["electrical-testing", "cable-testing"],
    services: ["testing", "thermography"],
    cover: "electrical-testing",
  },
  {
    slug: "textile-rmg",
    name: "Textile & RMG",
    icon: "Shirt",
    summary: "Keep spinning, dyeing and sewing floors running and compliant.",
    needs: [
      ["Compliance audits", "Light, noise and temperature on the floor."],
      ["Motor faults", "Catch bearing and winding trouble early."],
    ],
    products: ["hvac-clean-rooms", "electrical", "mechanical-maintenance"],
    solutions: ["condition-monitoring", "audits-assessments"],
    services: ["energy-audit", "thermography"],
    cover: "condition-monitoring",
  },
  {
    slug: "healthcare-pharma",
    name: "Healthcare & pharma",
    icon: "HeartPulse",
    summary: "Clean rooms, cold chain and biomedical equipment checks.",
    needs: [
      ["Mapping", "Log temperature and humidity in stores."],
      ["Clean rooms", "Particle count, airflow and pressure."],
    ],
    products: ["pharma-health-biomedical", "hvac-clean-rooms", "calibration"],
    solutions: ["healthcare", "analytical-labs"],
    services: ["calibration"],
    cover: "healthcare",
  },
  {
    slug: "manufacturing",
    name: "Manufacturing",
    icon: "Factory",
    summary: "Maintenance instruments for plants that can't afford to stop.",
    needs: [
      ["Planned maintenance", "Measure, record and compare every month."],
      ["Process loops", "Check transmitters without stopping the line."],
    ],
    products: ["electrical", "mechanical-maintenance", "calibration"],
    solutions: ["condition-monitoring", "test-benches"],
    services: ["instrument-fleet-amc", "calibration"],
    cover: "test-benches",
  },
  {
    slug: "construction",
    name: "Construction",
    icon: "HardHat",
    summary: "Site surveys, concrete checks and electrical handover tests.",
    needs: [
      ["Handover tests", "Loop, RCD and insulation in one visit."],
      ["Site records", "Distances and drawings as built."],
    ],
    products: ["civil-equipment", "education-research"],
    solutions: ["civil-ndt", "electrical-testing"],
    services: ["testing"],
    cover: "civil-ndt",
  },
  {
    slug: "metrology-labs",
    name: "Metrology labs",
    icon: "Scale",
    summary: "Reference standards and calibrators for working laboratories.",
    needs: [["Traceability", "Keep certificates and intervals in order."]],
    products: ["calibration"],
    solutions: ["analytical-labs"],
    services: ["calibration"],
    cover: "analytical-labs",
  },
  {
    slug: "research-education",
    name: "Research & education",
    icon: "GraduationCap",
    summary: "Bench instruments for teaching labs and research groups.",
    needs: [["Teaching labs", "Sturdy meters in class-size quantities."]],
    products: ["electrical", "education-research"],
    solutions: ["test-benches"],
    services: ["calibration"],
    cover: "test-benches",
  },
  {
    slug: "oil-gas",
    name: "Oil & gas",
    icon: "Fuel",
    summary: "Gas detection, process calibration and safe inspection.",
    needs: [["Leaks", "Find and record leaks before they grow."]],
    products: ["calibration", "temperature-meters"],
    solutions: ["condition-monitoring", "metal-weld-coating"],
    services: ["calibration"],
    cover: "metal-weld-coating",
  },
  {
    slug: "transportation",
    name: "Transportation",
    icon: "Car",
    summary: "Batteries, cables and signalling for rail, port and road.",
    needs: [["Standby batteries", "Know which cell is weak."]],
    products: ["fault-testing-diagnostics", "networking"],
    solutions: ["network-analysis", "cable-testing"],
    services: ["testing"],
    cover: "network-analysis",
  },
  {
    slug: "food-beverage",
    name: "Food & beverage",
    icon: "Leaf",
    summary: "Temperature, oil quality and cold storage checks.",
    needs: [["Cold chain", "Record temperature from store to truck."]],
    products: ["temperature-meters", "hvac-clean-rooms"],
    solutions: ["audits-assessments"],
    services: ["calibration", "energy-audit"],
    cover: "audits-assessments",
  },
  {
    slug: "agriculture",
    name: "Agriculture",
    icon: "Leaf",
    summary: "Moisture, water and storage conditions for growers.",
    needs: [["Storage", "Moisture and temperature in the godown."]],
    products: ["hvac-clean-rooms", "renewable-energy"],
    solutions: ["lightning-protection"],
    services: ["testing"],
    cover: "lightning-protection",
  },
];

export const industryIntro = (name: string) =>
  doc(
    `${name}: ${SAMPLE.toLowerCase()}`,
    "The introduction explains what this industry measures, why it matters, and which instruments and services fit. Two short paragraphs are enough before the cards below.",
  );

export const fieldActivities = [
  {
    slug: "demo-substation-thermography",
    title: "Thermal survey of a substation (sample)",
    kind: "Thermography",
    summary: "How a one-day infrared survey runs, from switchyard to report.",
    relatedHref: "/services/thermography",
    cover: "electrical-testing",
  },
  {
    slug: "demo-cable-fault-location",
    title: "Finding an underground cable fault (sample)",
    kind: "Field testing",
    summary: "Pre-location, pinpointing and the joint that caused it.",
    relatedHref: "/solutions/cable-testing",
    cover: "cable-testing",
  },
  {
    slug: "demo-onsite-calibration",
    title: "On-site calibration day (sample)",
    kind: "Calibration",
    summary: "Forty instruments checked without leaving the plant.",
    relatedHref: "/services/calibration",
    cover: "analytical-labs",
  },
  {
    slug: "demo-instrument-training",
    title: "Training a maintenance team (sample)",
    kind: "Training",
    summary: "Half a day on clamp meters, insulation testers and safety.",
    relatedHref: "/solutions/condition-monitoring",
    cover: "condition-monitoring",
  },
];

export const activityBody = (title: string) =>
  doc(
    `${title}. ${SAMPLE}`,
    "## What was asked",
    "One paragraph on the site and the problem, in plain words.",
    "## What was done",
    "One or two paragraphs on the method, the instruments used and how long it took.",
    "## What came out of it",
    "The findings and what happened next.",
  );

export const albums = [
  {
    slug: "demo-instruments",
    title: "Instruments (sample)",
    summary: "Product photos standing in for a real album.",
  },
  {
    slug: "demo-thermal-electrical",
    title: "Thermal & electrical (sample)",
    summary: "Product photos standing in for a real album.",
  },
];

export const legalPages = [
  {
    slug: "privacy",
    title: "Privacy policy",
    summary: "What we keep and why (sample text).",
  },
  {
    slug: "terms",
    title: "Terms of sale",
    summary: "How ordering and payment work (sample text).",
  },
  {
    slug: "returns",
    title: "Returns & warranty",
    summary: "Returning goods and warranty claims (sample text).",
  },
];

export const legalBody = (title: string) =>
  doc(
    `${title}. ${SAMPLE} The real policy is on the live website.`,
    "## First section",
    "A short paragraph, so the page can be seen with headings and body text.",
    "## Second section",
    "Another short paragraph.",
  );

/** Which products each home slide shows: matched to the slide's title. */
export const slideProducts: [title: RegExp, category: string[]][] = [
  [/infrared|thermal/i, ["thermal-imaging-cameras"]],
  [/process|transmitter/i, ["ma-loop-calibrators", "process-calibrators"]],
  [/flue/i, ["flue-gas-analysers"]],
  [/acoustic|leak/i, ["leak-detection", "industrial-imaging"]],
  [/humidity|logger/i, ["humidity-data-loggers"]],
  [/multimeter/i, ["digital-multimeters"]],
];
