/**
 * Tests À La Carte's grocery price retrieval function.
 * Verifies price selection, date filtering, and error handling.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

import { retrieveGroceryPrices } from "../retrieveGroceryPrices";

const CURRENT_DATE = new Date("2026-12-30T00:00:00Z");

type MockPriceRow = {
  ingredient_name: string;
  unit: string;
  unit_price: number | string;
  series_id?: string;
  price_month?: string;
  source_id?: number;
  observed_on?: string;
};

type MockQueryResult = {
  data: MockPriceRow[] | null;
  error: { message: string } | null;
};

/**
 * Creates a mock database query with the supplied results.
 */
function createMockQuery(results: MockQueryResult[]) {
  const query = {
    select: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    lte: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn(),
  };

  for (const result of results) {
    query.range.mockResolvedValueOnce(result);
  }

  query.range.mockResolvedValue({
    data: [],
    error: null,
  });

  return query;
}

/**
 * Creates a mock Supabase client for both grocery price tables.
 */
function createMockSupabase(
  blsResults: MockQueryResult[] = [],
  openPricesResults: MockQueryResult[] = [],
) {
  const blsQuery = createMockQuery(blsResults);
  const openPricesQuery = createMockQuery(openPricesResults);

  const from = vi.fn((table: string) => {
    if (table === "bls_grocery_prices") {
      return blsQuery;
    }

    if (table === "open_grocery_prices") {
      return openPricesQuery;
    }

    throw new Error(`Unexpected table: ${table}`);
  });

  const supabase = { from } as unknown as SupabaseClient;

  return {
    supabase,
    from,
    blsQuery,
    openPricesQuery,
  };
}

/**
 * Creates a BLS pasta price observation.
 */
function createBlsPrice(overrides: Partial<MockPriceRow> = {}): MockPriceRow {
  return {
    series_id: "APU0000701322",
    ingredient_name: "pasta",
    price_month: "2026-11-01",
    unit: "g",
    unit_price: 0.004,
    ...overrides,
  };
}

/**
 * Creates an Open Prices olive oil observation.
 */
function createOpenPrice(overrides: Partial<MockPriceRow> = {}): MockPriceRow {
  return {
    source_id: 1,
    ingredient_name: "olive oil",
    observed_on: "2026-12-21",
    unit: "ml",
    unit_price: 0.03,
    ...overrides,
  };
}

describe("retrieveGroceryPrices", () => {
  it("retrieves prices from both grocery price tables", async () => {
    const { supabase, from } = createMockSupabase(
      [
        {
          data: [createBlsPrice()],
          error: null,
        },
      ],
      [
        {
          data: [createOpenPrice()],
          error: null,
        },
      ],
    );

    const prices = await retrieveGroceryPrices(supabase, CURRENT_DATE);

    expect(from).toHaveBeenCalledWith("bls_grocery_prices");
    expect(from).toHaveBeenCalledWith("open_grocery_prices");

    expect(prices.size).toBe(2);

    expect(prices.get("pasta")).toEqual({
      ingredientName: "pasta",
      unit: "g",
      unitPrice: 0.004,
    });

    expect(prices.get("olive oil")).toEqual({
      ingredientName: "olive oil",
      unit: "ml",
      unitPrice: 0.03,
    });
  });

  it("selects the latest valid BLS price", async () => {
    const { supabase } = createMockSupabase([
      {
        data: [
          createBlsPrice({
            price_month: "2026-12-01",
            unit_price: 0,
          }),
          createBlsPrice({
            price_month: "2026-11-01",
            unit_price: 0.005,
          }),
          createBlsPrice({
            price_month: "2026-10-01",
            unit_price: 0.003,
          }),
        ],
        error: null,
      },
    ]);

    const prices = await retrieveGroceryPrices(supabase, CURRENT_DATE);

    expect(prices.get("pasta")?.unitPrice).toBe(0.005);
  });

  it("selects the median of an odd number of Open Prices observations", async () => {
    const { supabase } = createMockSupabase(
      [],
      [
        {
          data: [
            createOpenPrice({
              source_id: 1,
              unit_price: 1.2,
            }),
            createOpenPrice({
              source_id: 2,
              unit_price: 0.02,
            }),
            createOpenPrice({
              source_id: 3,
              unit_price: 0.04,
            }),
          ],
          error: null,
        },
      ],
    );

    const prices = await retrieveGroceryPrices(supabase, CURRENT_DATE);

    expect(prices.get("olive oil")?.unitPrice).toBe(0.04);
  });

  it("selects the median of an even number of Open Prices observations", async () => {
    const { supabase } = createMockSupabase(
      [],
      [
        {
          data: [
            createOpenPrice({
              source_id: 1,
              unit_price: 0.08,
            }),
            createOpenPrice({
              source_id: 2,
              unit_price: 0.02,
            }),
            createOpenPrice({
              source_id: 3,
              unit_price: 0.06,
            }),
            createOpenPrice({
              source_id: 4,
              unit_price: 0.04,
            }),
          ],
          error: null,
        },
      ],
    );

    const prices = await retrieveGroceryPrices(supabase, CURRENT_DATE);

    expect(prices.get("olive oil")?.unitPrice).toBeCloseTo(0.05);
  });

  it("converts numeric strings to numbers", async () => {
    const { supabase } = createMockSupabase(
      [
        {
          data: [
            createBlsPrice({
              unit_price: "0.004",
            }),
          ],
          error: null,
        },
      ],
      [
        {
          data: [
            createOpenPrice({
              unit_price: "0.032",
            }),
          ],
          error: null,
        },
      ],
    );

    const prices = await retrieveGroceryPrices(supabase, CURRENT_DATE);

    expect(prices.get("pasta")?.unitPrice).toBe(0.004);
    expect(prices.get("olive oil")?.unitPrice).toBe(0.032);
  });

  it("requests only recent grocery price observations", async () => {
    const { supabase, blsQuery, openPricesQuery } = createMockSupabase();

    await retrieveGroceryPrices(supabase, CURRENT_DATE);

    expect(blsQuery.gte).toHaveBeenCalledWith("price_month", "2026-09-01");

    expect(blsQuery.lte).toHaveBeenCalledWith("price_month", "2026-12-01");

    expect(openPricesQuery.gte).toHaveBeenCalledWith(
      "observed_on",
      "2026-07-03",
    );

    expect(openPricesQuery.lte).toHaveBeenCalledWith(
      "observed_on",
      "2026-12-30",
    );
  });

  it("excludes invalid prices and unexpected units", async () => {
    const { supabase } = createMockSupabase(
      [
        {
          data: [
            createBlsPrice({ unit_price: -0.004 }),
            createBlsPrice({ unit_price: 0 }),
            createBlsPrice({ unit_price: "invalid" }),
            createBlsPrice({ unit_price: Infinity }),
            createBlsPrice({ unit: "ml" }),
          ],
          error: null,
        },
      ],
      [
        {
          data: [
            createOpenPrice({ unit_price: -0.03 }),
            createOpenPrice({ unit_price: 0 }),
            createOpenPrice({ unit_price: "invalid" }),
            createOpenPrice({ unit_price: Infinity }),
            createOpenPrice({ unit: "g" }),
          ],
          error: null,
        },
      ],
    );

    const prices = await retrieveGroceryPrices(supabase, CURRENT_DATE);

    expect(prices.size).toBe(0);
  });

  it("omits ingredients without available prices", async () => {
    const { supabase } = createMockSupabase([
      {
        data: [createBlsPrice()],
        error: null,
      },
    ]);

    const prices = await retrieveGroceryPrices(supabase, CURRENT_DATE);

    expect(prices.size).toBe(1);
    expect(prices.has("pasta")).toBe(true);
    expect(prices.has("eggs")).toBe(false);
    expect(prices.has("olive oil")).toBe(false);
    expect(prices.has("onions")).toBe(false);
  });

  it("returns an empty map when no prices are available", async () => {
    const { supabase } = createMockSupabase();

    const prices = await retrieveGroceryPrices(supabase, CURRENT_DATE);

    expect(prices).toEqual(new Map());
  });

  it("retrieves all pages of Open Prices observations", async () => {
    const firstPage = Array.from({ length: 500 }, (_, index) =>
      createOpenPrice({
        source_id: index + 1,
        unit_price: 0.02,
      }),
    );

    const secondPage = [
      createOpenPrice({
        source_id: 501,
        unit_price: 0.06,
      }),
      createOpenPrice({
        source_id: 502,
        ingredient_name: "onions",
        unit: "unit",
        unit_price: 0.99,
      }),
    ];

    const { supabase, openPricesQuery } = createMockSupabase(
      [],
      [
        {
          data: firstPage,
          error: null,
        },
        {
          data: secondPage,
          error: null,
        },
      ],
    );

    const prices = await retrieveGroceryPrices(supabase, CURRENT_DATE);

    expect(openPricesQuery.range).toHaveBeenCalledTimes(2);
    expect(openPricesQuery.range).toHaveBeenNthCalledWith(1, 0, 499);
    expect(openPricesQuery.range).toHaveBeenNthCalledWith(2, 500, 999);

    expect(prices.get("olive oil")?.unitPrice).toBe(0.02);
    expect(prices.get("onions")?.unitPrice).toBe(0.99);
  });

  it("throws an error when BLS prices cannot be retrieved", async () => {
    const { supabase } = createMockSupabase([
      {
        data: null,
        error: {
          message: "Database connection failed",
        },
      },
    ]);

    await expect(retrieveGroceryPrices(supabase, CURRENT_DATE)).rejects.toThrow(
      "Failed to retrieve BLS prices: Database connection failed",
    );
  });

  it("throws an error when Open Prices cannot be retrieved", async () => {
    const { supabase } = createMockSupabase(
      [],
      [
        {
          data: null,
          error: {
            message: "Database connection failed",
          },
        },
      ],
    );

    await expect(retrieveGroceryPrices(supabase, CURRENT_DATE)).rejects.toThrow(
      "Failed to retrieve Open Prices: Database connection failed",
    );
  });
});
