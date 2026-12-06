// src/content/company.ts
// Facts used on the About and Contact pages.
// TODO: every value marked "placeholder" must be replaced with real details before launch.

export const company = {
  legalName: "S.I.R.C Engineering", // placeholder: registered company name
  /** Shown on the About page. Leave empty to hide the "Since" figure. */
  foundedYear: "", // placeholder, e.g. "2015"
  /** Postal address lines for the Contact page and footer. */
  addressLines: ["Chattogram, Bangladesh"], // placeholder: full street address
  /** Google Maps link for "Get directions". Empty hides the button. */
  mapUrl: "", // placeholder
  tradeLicence: "", // placeholder: trade licence / BIN, shown in the footer of legal pages
};

/** Short numbers on the About page. Empty list hides the row. TODO: replace with real figures. */
export const companyStats: { value: string; label: string }[] = [];

export const values = [
  {
    title: "Genuine instruments",
    body: "We supply through authorised channels, with the manufacturer's warranty and documents.",
  },
  {
    title: "Engineers, not just sellers",
    body: "The people who quote you also test, calibrate and inspect, so advice comes from field experience.",
  },
  {
    title: "Evidence you can defend",
    body: "Certificates and reports with as-found values, uncertainty and traceability, written for the auditor who reads them.",
  },
  {
    title: "Support after the sale",
    body: "Calibration, repair and training for the instruments you buy, and for the ones you already own.",
  },
];
