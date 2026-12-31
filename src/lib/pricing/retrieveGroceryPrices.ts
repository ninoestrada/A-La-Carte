/**
 * À La Carte's grocery price retrieval function.
 * Retrieves recent grocery prices for estimating recipe costs.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import {
  BLS_INGREDIENTS,
  OPEN_PRICES_INGREDIENTS,
} from "./ingredientPriceSources";

import type { IngredientUnitPrice } from "./types";

const BLS_MAX_AGE_MONTHS = 3;
const OPEN_PRICES_MAX_AGE_DAYS = 180;
const PAGE_SIZE = 500;

type GroceryPriceRow = {
  ingredient_name: string;
  unit: string;
  unit_price: number | string;
};

type BlsPriceRow = GroceryPriceRow & {
  series_id: string;
  price_month: string;
};

type OpenPriceRow = GroceryPriceRow & {
  source_id: number;
  observed_on: string;
};

/**
 * Calculates the median of a collection of prices.
 *
 * @param prices - The prices used to calculate the median.
 * @returns The median price, or null if no prices are available.
 */
function calculateMedian(prices: number[]): number | null {
  if (prices.length === 0) {
    return null;
  }

  const sortedPrices = [...prices].sort((first, second) => first - second);

  const middle = Math.floor(sortedPrices.length / 2);

  return sortedPrices.length % 2 === 0
    ? sortedPrices[middle - 1] / 2 + sortedPrices[middle] / 2
    : sortedPrices[middle];
}

/**
 * Retrieves recent BLS grocery price observations.
 *
 * @param supabase - The Supabase client.
 * @param earliestDate - The earliest acceptable price month.
 * @param latestDate - The latest acceptable price month.
 * @returns The available BLS price observations.
 * @throws If prices cannot be retrieved.
 */
async function retrieveBlsPrices(
  supabase: SupabaseClient,
  earliestDate: string,
  latestDate: string,
): Promise<BlsPriceRow[]> {
  const prices: BlsPriceRow[] = [];

  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("bls_grocery_prices")
      .select("series_id, ingredient_name, price_month, unit, unit_price")
      .in(
        "series_id",
        BLS_INGREDIENTS.map((ingredient) => ingredient.seriesId),
      )
      .gte("price_month", earliestDate)
      .lte("price_month", latestDate)
      .order("price_month", { ascending: false })
      .order("series_id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) {
      throw new Error(`Failed to retrieve BLS prices: ${error.message}`);
    }

    prices.push(...data);

    if (data.length < PAGE_SIZE) {
      return prices;
    }
  }
}

/**
 * Retrieves recent Open Prices grocery price observations.
 *
 * @param supabase - The Supabase client.
 * @param earliestDate - The earliest acceptable observation date.
 * @param latestDate - The latest acceptable observation date.
 * @returns The available Open Prices observations.
 * @throws If prices cannot be retrieved.
 */
async function retrieveOpenPrices(
  supabase: SupabaseClient,
  earliestDate: string,
  latestDate: string,
): Promise<OpenPriceRow[]> {
  const prices: OpenPriceRow[] = [];

  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("open_grocery_prices")
      .select("source_id, ingredient_name, observed_on, unit, unit_price")
      .in(
        "ingredient_name",
        OPEN_PRICES_INGREDIENTS.map((ingredient) => ingredient.name),
      )
      .gte("observed_on", earliestDate)
      .lte("observed_on", latestDate)
      .order("observed_on", { ascending: false })
      .order("source_id", { ascending: true })
      .order("ingredient_name", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) {
      throw new Error(`Failed to retrieve Open Prices: ${error.message}`);
    }

    prices.push(...data);

    if (data.length < PAGE_SIZE) {
      return prices;
    }
  }
}

/**
 * Retrieves representative grocery prices for recipe cost estimates.
 * Uses the latest valid BLS prices and median recent Open Prices.
 *
 * @param supabase - The Supabase client.
 * @param currentDate - The date used to determine price freshness.
 * @returns The available grocery prices by ingredient name.
 * @throws If grocery prices cannot be retrieved.
 */
export async function retrieveGroceryPrices(
  supabase: SupabaseClient,
  currentDate: Date = new Date(),
): Promise<Map<string, IngredientUnitPrice>> {
  const prices = new Map<string, IngredientUnitPrice>();

  const currentMonth = new Date(
    Date.UTC(currentDate.getUTCFullYear(), currentDate.getUTCMonth(), 1),
  );

  const earliestBlsDate = new Date(
    Date.UTC(
      currentDate.getUTCFullYear(),
      currentDate.getUTCMonth() - BLS_MAX_AGE_MONTHS,
      1,
    ),
  );

  const earliestOpenDate = new Date(currentDate);

  earliestOpenDate.setUTCDate(
    earliestOpenDate.getUTCDate() - OPEN_PRICES_MAX_AGE_DAYS,
  );

  const [blsPrices, openPrices] = await Promise.all([
    retrieveBlsPrices(
      supabase,
      earliestBlsDate.toISOString().slice(0, 10),
      currentMonth.toISOString().slice(0, 10),
    ),
    retrieveOpenPrices(
      supabase,
      earliestOpenDate.toISOString().slice(0, 10),
      currentDate.toISOString().slice(0, 10),
    ),
  ]);

  for (const ingredient of BLS_INGREDIENTS) {
    const latestPrice = blsPrices.find((price) => {
      const unitPrice = Number(price.unit_price);

      return (
        price.series_id === ingredient.seriesId &&
        price.ingredient_name === ingredient.name &&
        price.unit === ingredient.unit &&
        Number.isFinite(unitPrice) &&
        unitPrice > 0
      );
    });

    if (!latestPrice) {
      continue;
    }

    prices.set(ingredient.name, {
      ingredientName: ingredient.name,
      unit: ingredient.unit,
      unitPrice: Number(latestPrice.unit_price),
    });
  }

  for (const ingredient of OPEN_PRICES_INGREDIENTS) {
    const ingredientPrices = openPrices
      .filter(
        (price) =>
          price.ingredient_name === ingredient.name &&
          price.unit === ingredient.unit,
      )
      .map((price) => Number(price.unit_price))
      .filter((unitPrice) => Number.isFinite(unitPrice) && unitPrice > 0);

    const medianPrice = calculateMedian(ingredientPrices);

    if (medianPrice === null) {
      continue;
    }

    prices.set(ingredient.name, {
      ingredientName: ingredient.name,
      unit: ingredient.unit,
      unitPrice: medianPrice,
    });
  }

  return prices;
}
