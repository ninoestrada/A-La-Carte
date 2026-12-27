/**
 * À La Carte's grocery price collection tests.
 * Checks price collection, unit conversions, and error handling.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import { collectGroceryPrices } from "../collectGroceryPrices";
import { BLS_INGREDIENTS } from "../ingredientPriceSources";

const oliveOilRecord = {
  id: 1,
  type: "PRODUCT",
  price: 11.79,
  price_per: null,
  currency: "USD",
  date: "2026-12-09",
  category_tag: null,
  product_name: "Extra Virgin Olive Oil",
  product: {
    product_name: "Extra Virgin Olive Oil",
    product_quantity: 750,
    product_quantity_unit: "ml",
    quantity: "750 ml",
  },
  location: {
    osm_name: "Smart & Final",
    osm_address_country_code: "US",
  },
};

const onionRecord = {
  ...oliveOilRecord,
  id: 2,
  type: "CATEGORY",
  price: 0.99,
  price_per: "UNIT",
  category_tag: "en:onions",
  product_name: null,
  product: null,
};

const missingQuantityRecord = {
  ...oliveOilRecord,
  id: 3,
  product: {
    ...oliveOilRecord.product,
    product_quantity: null,
    product_quantity_unit: null,
  },
};

describe("collectGroceryPrices", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("collects and converts usable prices from both sources", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          status: "REQUEST_SUCCEEDED",
          Results: {
            series: BLS_INGREDIENTS.map((ingredient) => ({
              seriesID: ingredient.seriesId,
              data: [
                {
                  year: "2026",
                  period: "M11",
                  value: "4.021",
                },
              ],
            })),
          },
        }),
      )
      .mockResolvedValueOnce(
        Response.json({
          items: [
            oliveOilRecord,
            missingQuantityRecord,
            { ...oliveOilRecord, id: 4, price: null },
            { ...oliveOilRecord, id: 5, currency: undefined },
            { ...oliveOilRecord, id: 6, date: undefined },
            null,
            {
              id: 7,
              type: "PRODUCT",
              price: 10,
              currency: "USD",
              date: "2026-12-09",
              product: {
                product_quantity: 1,
                product_quantity_unit: "l",
              },
            },
          ],
          total: 7,
          pages: 1,
        }),
      )
      .mockResolvedValueOnce(
        Response.json({
          items: [onionRecord],
          total: 1,
          pages: 1,
        }),
      );

    vi.stubGlobal("fetch", fetchMock);

    const result = await collectGroceryPrices();

    expect(result.blsPrices).toHaveLength(BLS_INGREDIENTS.length);
    expect(result.openPrices).toHaveLength(3);
    expect(result.errors).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    expect(result.blsPrices[0].unitPrice).toBeCloseTo(4.021 / 453.59237);

    expect(result.openPrices[0]).toMatchObject({
      ingredientName: "olive oil",
      quantity: 750,
      unit: "ml",
    });

    expect(result.openPrices[0].unitPrice).toBeCloseTo(11.79 / 750);

    expect(result.openPrices[1]).toMatchObject({
      sourceId: 7,
      ingredientName: "olive oil",
      productName: null,
      storeName: null,
      quantity: 1000,
      unit: "ml",
      unitPrice: 0.01,
    });

    expect(result.openPrices[2]).toMatchObject({
      ingredientName: "onions",
      quantity: 1,
      unit: "unit",
      unitPrice: 0.99,
    });
  });

  it("keeps successfully collected prices when requests fail", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(
        Response.json({
          items: [oliveOilRecord],
          total: 1,
          pages: 1,
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 503 }));

    vi.stubGlobal("fetch", fetchMock);

    const result = await collectGroceryPrices();

    expect(result.blsPrices).toHaveLength(0);
    expect(result.openPrices).toHaveLength(1);
    expect(result.errors).toHaveLength(2);
    expect(result.openPrices[0].ingredientName).toBe("olive oil");
  });
});
