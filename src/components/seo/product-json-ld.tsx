// src/components/seo/product-json-ld.tsx
// What search engines and AI assistants read about one product: photos, key figures, and
// the price, stock, delivery and warranty when it's sold at a fixed price.
import { absoluteUrl } from "@/config/site";
import { keySpecs } from "@/lib/catalog/specs";
import type { ProductDetail } from "@/lib/catalog/types";
import { getSiteSettings } from "@/lib/settings";
import { JsonLd, ORGANIZATION_REF, returnPolicyLd } from "./json-ld";

export async function ProductJsonLd({
  product,
  description,
}: {
  product: ProductDetail;
  description: string;
}) {
  const url = absoluteUrl(`/product/${product.slug}`);
  return (
    <JsonLd
      data={{
        "@type": "Product",
        "@id": `${url}#product`,
        name: product.name,
        description,
        image: product.images.map((i) => i.url),
        sku: product.sku,
        mpn: product.model,
        model: product.model,
        brand: product.brand
          ? { "@type": "Brand", name: product.brand.name }
          : undefined,
        category: product.trail.map((t) => t.name).join(" > "),
        countryOfOrigin: product.countryOfOrigin,
        additionalProperty: keySpecs(product.specs, 12).map((s) => ({
          "@type": "PropertyValue",
          name: s.label,
          value: s.value,
        })),
        url,
        // A price only when it's shown; "price on request" products have no offer
        offers:
          product.priceMode === "FIXED" && product.price
            ? await offerLd(product, product.price, url)
            : undefined,
      }}
    />
  );
}

async function offerLd(product: ProductDetail, price: number, url: string) {
  const { delivery } = await getSiteSettings();
  // One entry for the whole country: Google doesn't read areas inside Bangladesh
  const zone = delivery.zones.find((z) => !z.district);
  const days = zone?.eta.match(/(\d+)\s*[–-]\s*(\d+)/);
  const free = delivery.freeFrom !== null && price >= delivery.freeFrom;
  return {
    "@type": "Offer",
    url,
    priceCurrency: "BDT",
    price,
    itemCondition: "https://schema.org/NewCondition",
    availability:
      product.stockStatus === "IN_STOCK"
        ? "https://schema.org/InStock"
        : "https://schema.org/BackOrder",
    seller: ORGANIZATION_REF,
    warranty: product.warrantyMonths
      ? {
          "@type": "WarrantyPromise",
          durationOfWarranty: {
            "@type": "QuantitativeValue",
            value: product.warrantyMonths,
            unitCode: "MON",
          },
        }
      : undefined,
    shippingDetails: zone
      ? {
          "@type": "OfferShippingDetails",
          shippingRate: {
            "@type": "MonetaryAmount",
            value: free ? 0 : zone.fee,
            currency: "BDT",
          },
          shippingDestination: {
            "@type": "DefinedRegion",
            addressCountry: "BD",
          },
          deliveryTime: days
            ? {
                "@type": "ShippingDeliveryTime",
                transitTime: {
                  "@type": "QuantitativeValue",
                  minValue: Number(days[1]),
                  maxValue: Number(days[2]),
                  unitCode: "DAY",
                },
              }
            : undefined,
        }
      : undefined,
    hasMerchantReturnPolicy: returnPolicyLd(),
  };
}
