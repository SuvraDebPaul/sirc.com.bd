// src/config/commerce.ts
// Checkout settings. Safe to import from server and client code.

/**
 * Delivery zones and fees in taka.
 * TODO: placeholder fees and times, confirm with your courier before launch.
 * `district` limits a zone to one district (checked on the server too).
 */
export const deliveryZones = [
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

export type DeliveryZoneId = (typeof deliveryZones)[number]["id"];

export const findZone = (id: string) => deliveryZones.find((z) => z.id === id);

/** Orders at or above this subtotal ship free. TODO: confirm, or set to null to switch off. */
export const freeDeliveryFrom: number | null = 50_000;

export const deliveryFeeFor = (zoneId: string, subtotal: number) => {
  const zone = findZone(zoneId);
  if (!zone) return null;
  return freeDeliveryFrom !== null && subtotal >= freeDeliveryFrom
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
