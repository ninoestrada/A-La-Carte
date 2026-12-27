/**
 * À La Carte's grocery price saving tests.
 * Checks that prices are saved correctly and errors are handled.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

import type { GroceryPriceCollection } from "../collectGroceryPrices";
import { saveGroceryPrices } from "../saveGroceryPrices";

const collection: GroceryPriceCollection = {
  blsPrices: [
    {
      source: "bls",
      seriesId: "APU0000708111",
      ingredientName: "eggs",
      price: 3,
      quantity: 12,
      unit: "unit",
      unitPrice: 0.25,
      currency: "USD",
      month: "2026-11",
    },
  ],
  openPrices: [
    {
      source: "open-prices",
      sourceId: 123,
      ingredientName: "olive oil",
      categoryTag: "en:olive-oils",
      productName: "Extra Virgin Olive Oil",
      storeName: "Grocery Store",
      price: 10,
      quantity: 500,
      unit: "ml",
      unitPrice: 0.02,
      currency: "USD",
      date: "2026-12-09",
    },
  ],
  errors: [],
};

/**
 * Creates a mock Supabase client for testing.
 *
 * @returns The mock client and its database functions.
 */
function createMockSupabase() {
  const upsert = vi.fn().mockResolvedValue({ error: null });
  const from = vi.fn().mockReturnValue({ upsert });

  return {
    supabase: { from } as unknown as SupabaseClient,
    from,
    upsert,
  };
}

describe("saveGroceryPrices", () => {
  it("saves prices from both sources", async () => {
    const { supabase, from, upsert } = createMockSupabase();

    const result = await saveGroceryPrices(supabase, collection);

    expect(from).toHaveBeenNthCalledWith(1, "bls_grocery_prices");
    expect(from).toHaveBeenNthCalledWith(2, "open_grocery_prices");

    expect(upsert).toHaveBeenNthCalledWith(
      1,
      [
        {
          series_id: "APU0000708111",
          ingredient_name: "eggs",
          price_month: "2026-11-01",
          price: 3,
          quantity: 12,
          unit: "unit",
          currency: "USD",
          collected_at: expect.any(String),
        },
      ],
      { onConflict: "series_id,price_month" },
    );

    expect(upsert).toHaveBeenNthCalledWith(
      2,
      [
        {
          source_id: 123,
          ingredient_name: "olive oil",
          category_tag: "en:olive-oils",
          product_name: "Extra Virgin Olive Oil",
          store_name: "Grocery Store",
          observed_on: "2026-12-09",
          price: 10,
          quantity: 500,
          unit: "ml",
          currency: "USD",
          collected_at: expect.any(String),
        },
      ],
      { onConflict: "source_id,ingredient_name" },
    );

    expect(result).toEqual({
      blsPricesSaved: 1,
      openPricesSaved: 1,
      errors: [],
    });
  });

  it("continues saving when one source fails", async () => {
    const { supabase, upsert } = createMockSupabase();

    upsert.mockResolvedValueOnce({
      error: { message: "Failed to save prices" },
    });

    const result = await saveGroceryPrices(supabase, collection);

    expect(result.blsPricesSaved).toBe(0);
    expect(result.openPricesSaved).toBe(1);
    expect(result.errors).toHaveLength(1);
  });

  it("skips database requests when no prices are available", async () => {
    const { supabase, from } = createMockSupabase();

    const result = await saveGroceryPrices(supabase, {
      blsPrices: [],
      openPrices: [],
      errors: [],
    });

    expect(from).not.toHaveBeenCalled();

    expect(result).toEqual({
      blsPricesSaved: 0,
      openPricesSaved: 0,
      errors: [],
    });
  });
});
