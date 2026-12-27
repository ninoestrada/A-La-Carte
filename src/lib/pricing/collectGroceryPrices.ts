/**
 * À La Carte's grocery price collection function.
 * Collects and converts ingredient prices from BLS and Open Prices.
 */

import { type BlsPriceRecord, fetchBlsPrices } from "./fetchBlsPrices";
import { fetchOpenPrices } from "./fetchOpenPrices";
import {
  BLS_INGREDIENTS,
  OPEN_PRICES_INGREDIENTS,
} from "./ingredientPriceSources";
import {
  type NormalizedGroceryPrice,
  normalizeGroceryPrice,
} from "./normalizeGroceryPrice";

type CollectedBlsPrice = BlsPriceRecord & {
  ingredientName: string;
  quantity: number;
  unit: "g" | "ml" | "unit";
  unitPrice: number;
};

type CollectedOpenPrice = NormalizedGroceryPrice & {
  ingredientName: string;
};

export type GroceryPriceCollection = {
  blsPrices: CollectedBlsPrice[];
  openPrices: CollectedOpenPrice[];
  errors: string[];
};

/**
 * Collects grocery prices from BLS and Open Prices.
 *
 * @returns The collected prices and any errors.
 */
export async function collectGroceryPrices(): Promise<GroceryPriceCollection> {
  const collection: GroceryPriceCollection = {
    blsPrices: [],
    openPrices: [],
    errors: [],
  };

  try {
    const seriesIds = BLS_INGREDIENTS.map((ingredient) => ingredient.seriesId);

    const prices = await fetchBlsPrices(seriesIds);

    for (const ingredient of BLS_INGREDIENTS) {
      const record = prices.find(
        (price) => price.seriesId === ingredient.seriesId,
      );

      if (!record) {
        collection.errors.push(`No BLS price found for ${ingredient.name}`);
        continue;
      }

      collection.blsPrices.push({
        ...record,
        ingredientName: ingredient.name,
        quantity: ingredient.quantity,
        unit: ingredient.unit,
        unitPrice: record.price / ingredient.quantity,
      });
    }
  } catch (error) {
    collection.errors.push(`BLS: ${String(error)}`);
  }

  for (const ingredient of OPEN_PRICES_INGREDIENTS) {
    try {
      const response = await fetchOpenPrices(
        ingredient.categoryTag,
        ingredient.priceType,
      );

      let collectedCount = 0;

      for (const record of response.items) {
        const price = normalizeGroceryPrice(record, ingredient.categoryTag);

        if (!price || price.unit !== ingredient.unit) {
          continue;
        }

        collection.openPrices.push({
          ...price,
          ingredientName: ingredient.name,
        });

        collectedCount += 1;
      }

      if (collectedCount === 0) {
        collection.errors.push(
          `No usable Open Prices records found for ${ingredient.name}`,
        );
      }
    } catch (error) {
      collection.errors.push(
        `Open Prices (${ingredient.name}): ${String(error)}`,
      );
    }
  }

  return collection;
}
