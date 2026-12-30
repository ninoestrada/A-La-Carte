/**
 * À La Carte's recipe cost estimation function.
 * Calculates estimated recipe costs and costs per serving
 * using available grocery prices.
 */

import { convertQuantity } from "./convertMeasurement";
import { matchIngredient } from "./matchIngredient";
import { parseMeasurement } from "./parseMeasurement";

import type {
  IngredientUnitPrice,
  RecipeCostEstimate,
  RecipeCostIngredient,
  UnpricedIngredient,
} from "./types";

/**
 * Rounds a cost to the nearest cent.
 *
 * @param cost - The cost before rounding.
 * @returns The rounded cost.
 */
function roundCost(cost: number): number {
  return Math.round((cost + Number.EPSILON) * 100) / 100;
}

/**
 * Calculates the estimated cost of a recipe and its cost per serving.
 * Keeps track of ingredients that could not be priced.
 *
 * @param ingredients - The ingredients used in the recipe.
 * @param prices - The available grocery prices by ingredient name.
 * @param servings - The number of servings the recipe makes.
 * @returns The estimated recipe costs and any unpriced ingredients.
 */
export function calculateRecipeCost(
  ingredients: RecipeCostIngredient[],
  prices: ReadonlyMap<string, IngredientUnitPrice>,
  servings: number | null = null,
): RecipeCostEstimate {
  let subtotal = 0;
  let pricedIngredientCount = 0;

  const unpricedIngredients: UnpricedIngredient[] = [];

  for (const ingredient of ingredients) {
    const ingredientName = matchIngredient(ingredient.name);

    if (!ingredientName) {
      unpricedIngredients.push({
        name: ingredient.name,
        reason: "unmatched-ingredient",
      });

      continue;
    }

    const measurement = parseMeasurement(ingredient.quantity, ingredient.unit);

    if (!measurement) {
      unpricedIngredients.push({
        name: ingredient.name,
        reason: "missing-quantity",
      });

      continue;
    }

    const price = prices.get(ingredientName);

    if (!price || !Number.isFinite(price.unitPrice) || price.unitPrice <= 0) {
      unpricedIngredients.push({
        name: ingredient.name,
        reason: "missing-price",
      });

      continue;
    }

    const convertedQuantity = convertQuantity(
      measurement.quantity,
      measurement.unit,
      price.unit,
    );

    if (convertedQuantity === null) {
      unpricedIngredients.push({
        name: ingredient.name,
        reason: "unsupported-unit",
      });

      continue;
    }

    const ingredientCost = convertedQuantity * price.unitPrice;
    const updatedSubtotal = subtotal + ingredientCost;

    if (
      !Number.isFinite(ingredientCost) ||
      !Number.isFinite(updatedSubtotal * 100)
    ) {
      unpricedIngredients.push({
        name: ingredient.name,
        reason: "missing-price",
      });

      continue;
    }

    subtotal = updatedSubtotal;
    pricedIngredientCount++;
  }

  const ingredientCount = ingredients.length;

  const validServings =
    servings !== null && Number.isInteger(servings) && servings > 0
      ? servings
      : null;

  const status =
    pricedIngredientCount === 0
      ? "unavailable"
      : pricedIngredientCount === ingredientCount
        ? "complete"
        : "partial";

  const totalCost = status === "complete" ? roundCost(subtotal) : null;

  const knownSubtotal = pricedIngredientCount > 0 ? roundCost(subtotal) : null;

  const costPerServing =
    status === "complete" && validServings !== null
      ? roundCost(subtotal / validServings)
      : null;

  return {
    status,
    totalCost,
    knownSubtotal,
    costPerServing,
    servings: validServings,
    ingredientCount,
    pricedIngredientCount,
    unpricedIngredients,
  };
}
