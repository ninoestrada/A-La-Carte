/**
 * À La Carte's external recipe collection.
 * Loads recipes from external providers and combines them without duplicates.
 */

import "server-only";

import { getMealsByCategory, getMealsByCuisine } from "./themealdb";
import type { ExternalRecipeSummary } from "./types";

interface ExternalRecipesResult {
  recipes: ExternalRecipeSummary[];
  loadError: boolean;
}

/**
 * Combines external recipes without adding duplicates.
 *
 * @param recipes - The recipes to combine.
 * @returns The combined recipes with their available information.
 */
function combineExternalRecipes(
  recipes: ExternalRecipeSummary[],
): ExternalRecipeSummary[] {
  const combinedRecipes = new Map<string, ExternalRecipeSummary>();

  for (const recipe of recipes) {
    const key = `${recipe.source}:${recipe.id}`;
    const existingRecipe = combinedRecipes.get(key);

    if (existingRecipe) {
      combinedRecipes.set(key, {
        ...existingRecipe,
        image_url: existingRecipe.image_url || recipe.image_url,
        cuisine: existingRecipe.cuisine ?? recipe.cuisine,
        category: existingRecipe.category ?? recipe.category,
        dietary_tags: existingRecipe.dietary_tags ?? recipe.dietary_tags,
      });
    } else {
      combinedRecipes.set(key, recipe);
    }
  }

  return [...combinedRecipes.values()];
}

/**
 * Loads external recipes for the homepage.
 *
 * @returns The available recipes and whether any requests failed.
 */
export async function loadExternalRecipes(): Promise<ExternalRecipesResult> {
  const results = await Promise.allSettled([
    getMealsByCuisine("Italian"),
    getMealsByCategory("Vegetarian"),
  ]);

  const recipes: ExternalRecipeSummary[] = [];
  let loadError = false;

  for (const result of results) {
    if (result.status === "fulfilled") {
      recipes.push(...result.value);
    } else {
      loadError = true;
      console.error("Unable to load external recipes:", result.reason);
    }
  }

  return {
    recipes: combineExternalRecipes(recipes),
    loadError,
  };
}
