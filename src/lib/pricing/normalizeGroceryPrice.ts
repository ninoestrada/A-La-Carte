/**
 * À La Carte's grocery price conversion function.
 * Calculates prices per gram, milliliter, or item.
 */

import type { OpenPriceRecord } from "./fetchOpenPrices";

type PriceUnit = "g" | "ml" | "unit";

type PriceQuantity = {
  quantity: number;
  unit: PriceUnit;
};

export type NormalizedGroceryPrice = {
  source: "open-prices";
  sourceId: number;
  categoryTag: string;
  productName: string | null;
  storeName: string | null;
  price: number;
  quantity: number;
  unit: PriceUnit;
  unitPrice: number;
  currency: string;
  date: string;
};

/**
 * Converts the quantity and unit of a grocery price.
 *
 * @param record - The grocery price information.
 * @returns The converted quantity and unit, or null if unavailable.
 */
function getPriceQuantity(record: OpenPriceRecord): PriceQuantity | null {
  const pricePer = record.price_per ?? null;

  if (record.type === "CATEGORY") {
    switch (pricePer) {
      case "KILOGRAM":
        return { quantity: 1000, unit: "g" };
      case "LITER":
        return { quantity: 1000, unit: "ml" };
      case "UNIT":
        return { quantity: 1, unit: "unit" };
      default:
        return null;
    }
  }

  if (pricePer !== null && pricePer !== "UNIT") {
    return null;
  }

  const quantity = record.product?.product_quantity;
  const unit = record.product?.product_quantity_unit;

  if (!quantity || quantity <= 0 || !unit) {
    return null;
  }

  switch (unit.toLowerCase()) {
    case "g":
      return { quantity, unit: "g" };
    case "kg":
      return { quantity: quantity * 1000, unit: "g" };
    case "ml":
      return { quantity, unit: "ml" };
    case "l":
      return { quantity: quantity * 1000, unit: "ml" };
    case "unit":
      return { quantity, unit: "unit" };
    default:
      return null;
  }
}

/**
 * Calculates the price per gram, milliliter, or item.
 *
 * @param record - The grocery price information.
 * @param categoryTag - The ingredient category.
 * @returns The grocery price with its converted quantity and unit price,
 * or null if unavailable.
 */
export function normalizeGroceryPrice(
  record: OpenPriceRecord,
  categoryTag: string,
): NormalizedGroceryPrice | null {
  const { price, currency, date } = record;

  if (typeof price !== "number" || price <= 0 || currency !== "USD" || !date) {
    return null;
  }

  const priceQuantity = getPriceQuantity(record);

  if (!priceQuantity) {
    return null;
  }

  const { quantity, unit } = priceQuantity;

  return {
    source: "open-prices",
    sourceId: record.id,
    categoryTag,
    productName: record.product?.product_name ?? record.product_name ?? null,
    storeName: record.location?.osm_name ?? null,
    price,
    quantity,
    unit,
    unitPrice: price / quantity,
    currency,
    date,
  };
}
