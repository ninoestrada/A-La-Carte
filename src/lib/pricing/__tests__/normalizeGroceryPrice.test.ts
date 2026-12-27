/**
 * À La Carte's grocery price conversion tests.
 * Checks how prices per liter are handled.
 */

import { describe, expect, it } from "vitest";

import type { OpenPriceRecord } from "../fetchOpenPrices";
import { normalizeGroceryPrice } from "../normalizeGroceryPrice";

const categoryRecord: OpenPriceRecord = {
  id: 1,
  type: "CATEGORY",
  price: 8,
  price_per: "LITER",
  currency: "USD",
  date: "2026-12-09",
};

describe("normalizeGroceryPrice", () => {
  it("converts prices per liter to prices per milliliter", () => {
    expect(
      normalizeGroceryPrice(categoryRecord, "en:olive-oils"),
    ).toMatchObject({
      quantity: 1000,
      unit: "ml",
      unitPrice: 0.008,
    });
  });

  it("skips packaged product prices reported per liter", () => {
    const record: OpenPriceRecord = {
      ...categoryRecord,
      type: "PRODUCT",
      product: {
        product_quantity: 500,
        product_quantity_unit: "ml",
      },
    };

    expect(normalizeGroceryPrice(record, "en:olive-oils")).toBeNull();
  });
});
