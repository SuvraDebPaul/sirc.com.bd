// scripts/demo/demo-content.ts
// Names and the two sample photo albums for scripts/demo/seed-demo.ts. Everything here is invented:
// the companies, people and phone numbers aren't real, and the albums aren't for publishing.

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
