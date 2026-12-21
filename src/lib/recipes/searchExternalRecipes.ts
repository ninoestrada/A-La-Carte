/**
 * À La Carte's external recipe search function.
 * Retrieves external recipes that match the user's search.
 */

import type { ExternalRecipeSummary } from "./types";

/**
 * Searches for external recipes.
 *
 * @param query - The user's search.
 * @param signal - Allows the search request to be cancelled.
 * @returns The matching external recipes.
 */
export async function searchExternalRecipes(
  query: string,
  signal?: AbortSignal,
): Promise<ExternalRecipeSummary[]> {
  const parameters = new URLSearchParams({ q: query });

  const response = await fetch(
    `/api/external-recipes/themealdb/search?${parameters}`,
    { signal },
  );

  if (!response.ok) {
    throw new Error("Unable to search external recipes.");
  }

  return response.json();
}
