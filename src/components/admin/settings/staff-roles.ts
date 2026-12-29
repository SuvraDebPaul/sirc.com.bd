// src/components/admin/settings/staff-roles.ts
// What each role can do, in words: on the staff list and where a role is chosen.
export type Role = "ADMIN" | "STAFF";

export const roles: { value: Role; label: string; text: string }[] = [
  {
    value: "STAFF",
    label: "Staff",
    text: "Daily work: leads, quotations, orders, deliveries, purchases, products and the website. Can't delete records or see profit.",
  },
  {
    value: "ADMIN",
    label: "Admin",
    text: "Everything staff can do, plus deleting, profit and reports, money accounts, VAT, staff and settings.",
  },
];
