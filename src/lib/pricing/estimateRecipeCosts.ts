/**
 * À La Carte's recipe pricing integration.
 * Calculates estimated costs for local and external recipes.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import type { RecipeSummary } from "@/lib/recipes/types";

import { calculateRecipeCost } from "./estimateRecipeCost";
import { retrieveGroceryPrices } from "./retrieveGroceryPrices";

/**
 * Calculates estimated costs for a collection of recipes.
 *
 * @param supabase - The Supabase client used to retrieve grocery prices.
 * @param recipes - The recipes to estimate costs for.
 * @returns The recipes with their estimated costs.
 */
export async function estimateRecipeCosts<T extends RecipeSummary>(
  supabase: SupabaseClient,
  recipes: T[],
): Promise<T[]> {
  if (recipes.length === 0) {
    return recipes;
  }

  const hasIngredients = recipes.some(
    (recipe) => recipe.recipe_ingredients.length > 0,
  );

  if (!hasIngredients) {
    return recipes.map((recipe) => ({
      ...recipe,
      estimated_cost: null,
    }));
  }

  try {
    const prices = await retrieveGroceryPrices(supabase);

    return recipes.map((recipe) => ({
      ...recipe,
      estimated_cost:
        recipe.recipe_ingredients.length > 0
          ? calculateRecipeCost(
              recipe.recipe_ingredients.map((ingredient) => ({
                name: ingredient.name,
                quantity: ingredient.quantity ?? null,
                unit: ingredient.unit ?? null,
              })),
              prices,
              recipe.servings,
            )
          : null,
    }));
  } catch (error) {
    console.error("Unable to estimate recipe costs:", error);

    return recipes.map((recipe) => ({
      ...recipe,
      estimated_cost: null,
    }));
  }
}
