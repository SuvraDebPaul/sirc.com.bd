// src/config/commerce.ts
// Checkout settings. Safe to import from server and client code.

/**
 * The delivery areas. Fees, delivery times and the free-delivery threshold are edited on
 * /admin/settings (SiteSettings); these are the areas themselves and the values used
 * when nothing has been saved yet.
 * `district` limits an area to one district (checked on the server too).
 */
export const deliveryAreas = [
  {
    id: "chattogram-city",
    label: "Chattogram city",
    district: "Chattogram",
    fee: 80,
    eta: "1–2 working days",
  },
  {
    id: "dhaka-city",
    label: "Dhaka city",
    district: "Dhaka",
    fee: 120,
    eta: "2–3 working days",
  },
  {
    id: "rest-of-country",
    label: "Rest of Bangladesh",
    district: null,
    fee: 150,
    eta: "3–5 working days",
  },
] as const;

export type DeliveryZoneId = (typeof deliveryAreas)[number]["id"];

export type DeliveryZone = {
  id: DeliveryZoneId;
  label: string;
  district: string | null;
  fee: number;
  eta: string;
};

/** Delivery charges as set on /admin/settings. */
export type DeliverySettings = {
  zones: DeliveryZone[];
  /** Orders at or above this subtotal ship free; null: never free. */
  freeFrom: number | null;
};

export const defaultDelivery: DeliverySettings = {
  zones: deliveryAreas.map((z) => ({ ...z })),
  freeFrom: 50_000,
};

/** The area's name, for orders (works for any saved area id). */
export const deliveryAreaLabel = (id: string) =>
  deliveryAreas.find((z) => z.id === id)?.label ?? id;

export const findZone = (delivery: DeliverySettings, id: string) =>
  delivery.zones.find((z) => z.id === id);

export const deliveryFeeFor = (
  delivery: DeliverySettings,
  zoneId: string,
  subtotal: number,
) => {
  const zone = findZone(delivery, zoneId);
  if (!zone) return null;
  return delivery.freeFrom !== null && subtotal >= delivery.freeFrom
    ? 0
    : zone.fee;
};

/** The 64 districts of Bangladesh (current English spellings). */
export const districts = [
  "Bagerhat",
  "Bandarban",
  "Barguna",
  "Barishal",
  "Bhola",
  "Bogura",
  "Brahmanbaria",
  "Chandpur",
  "Chapai Nawabganj",
  "Chattogram",
  "Chuadanga",
  "Cox's Bazar",
  "Cumilla",
  "Dhaka",
  "Dinajpur",
  "Faridpur",
  "Feni",
  "Gaibandha",
  "Gazipur",
  "Gopalganj",
  "Habiganj",
  "Jamalpur",
  "Jashore",
  "Jhalokathi",
  "Jhenaidah",
  "Joypurhat",
  "Khagrachhari",
  "Khulna",
  "Kishoreganj",
  "Kurigram",
  "Kushtia",
  "Lakshmipur",
  "Lalmonirhat",
  "Madaripur",
  "Magura",
  "Manikganj",
  "Meherpur",
  "Moulvibazar",
  "Munshiganj",
  "Mymensingh",
  "Naogaon",
  "Narail",
  "Narayanganj",
  "Narsingdi",
  "Natore",
  "Netrokona",
  "Nilphamari",
  "Noakhali",
  "Pabna",
  "Panchagarh",
  "Patuakhali",
  "Pirojpur",
  "Rajbari",
  "Rajshahi",
  "Rangamati",
  "Rangpur",
  "Satkhira",
  "Shariatpur",
  "Sherpur",
  "Sirajganj",
  "Sunamganj",
  "Sylhet",
  "Tangail",
  "Thakurgaon",
] as const;

export const orderStatusLabel = {
  PENDING: "Order received",
  CONFIRMED: "Confirmed",
  SHIPPED: "On the way",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
} as const;
