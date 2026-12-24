/**
 * À La Carte's grocery price saving function.
 * Saves collected grocery prices to Supabase.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import type { GroceryPriceCollection } from "./collectGroceryPrices";

type GroceryPriceSaveResult = {
  blsPricesSaved: number;
  openPricesSaved: number;
  errors: string[];
};

/**
 * Saves grocery prices to Supabase.
 *
 * @param supabase - The Supabase client.
 * @param collection - The grocery prices to save.
 * @returns The number of prices saved and any errors.
 */
export async function saveGroceryPrices(
  supabase: SupabaseClient,
  collection: GroceryPriceCollection,
): Promise<GroceryPriceSaveResult> {
  const result: GroceryPriceSaveResult = {
    blsPricesSaved: 0,
    openPricesSaved: 0,
    errors: [],
  };

  const collectedAt = new Date().toISOString();

  if (collection.blsPrices.length > 0) {
    try {
      const prices = collection.blsPrices.map((record) => ({
        series_id: record.seriesId,
        ingredient_name: record.ingredientName,
        price_month: `${record.month}-01`,
        price: record.price,
        quantity: record.quantity,
        unit: record.unit,
        currency: record.currency,
        collected_at: collectedAt,
      }));

      const { error } = await supabase
        .from("bls_grocery_prices")
        .upsert(prices, {
          onConflict: "series_id,price_month",
        });

      if (error) {
        throw new Error(error.message);
      }

      result.blsPricesSaved = prices.length;
    } catch (error) {
      result.errors.push(`BLS: ${String(error)}`);
    }
  }

  if (collection.openPrices.length > 0) {
    try {
      const prices = collection.openPrices.map((record) => ({
        source_id: record.sourceId,
        ingredient_name: record.ingredientName,
        category_tag: record.categoryTag,
        product_name: record.productName,
        store_name: record.storeName,
        observed_on: record.date,
        price: record.price,
        quantity: record.quantity,
        unit: record.unit,
        currency: record.currency,
        collected_at: collectedAt,
      }));

      const { error } = await supabase
        .from("open_grocery_prices")
        .upsert(prices, {
          onConflict: "source_id,ingredient_name",
        });

      if (error) {
        throw new Error(error.message);
      }

      result.openPricesSaved = prices.length;
    } catch (error) {
      result.errors.push(`Open Prices: ${String(error)}`);
    }
  }

  return result;
}
