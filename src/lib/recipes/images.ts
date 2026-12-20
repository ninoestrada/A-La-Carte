/**
 * À La Carte's shared recipe photo functions.
 * Handles photo URLs for local and external recipes.
 */

import type { RecipeSummary } from "./types";

/**
 * Gets the photo URL for a recipe.
 *
 * @param recipe - The recipe to display.
 * @returns The photo URL or an empty string if unavailable.
 */
export function getRecipeImage(recipe: RecipeSummary): string {
  if (recipe.image_url?.startsWith("https://")) {
    return recipe.image_url;
  }

  if (recipe.source === "themealdb") {
    return "";
  }

  return recipe.image_url ? `/api/recipes/${recipe.id}/image` : "";
}
