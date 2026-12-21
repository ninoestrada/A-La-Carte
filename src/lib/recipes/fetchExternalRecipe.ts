/**
 * À La Carte's external recipe loading function.
 * Loads ingredients, instructions, and other recipe details.
 */

import type { ExternalRecipeDetails } from "./types";

/**
 * Loads the details of an external recipe.
 *
 * @param recipeId - The ID of the recipe to load.
 * @param signal - Allows the request to be cancelled if needed.
 * @returns The recipe details.
 */
export async function fetchExternalRecipe(
  recipeId: string,
  signal?: AbortSignal,
): Promise<ExternalRecipeDetails> {
  const response = await fetch(
    `/api/external-recipes/themealdb/${encodeURIComponent(recipeId)}`,
    {
      signal,
      cache: "no-store",
    },
  );

  if (!response.ok) {
    throw new Error("Unable to load external recipe details.");
  }

  return response.json();
}
