/**
 * À La Carte's external recipe search hook.
 * Manages search results, loading, and failed requests.
 */

import { useEffect, useState } from "react";

import { searchExternalRecipes } from "@/lib/recipes/searchExternalRecipes";
import type { ExternalRecipeSummary } from "@/lib/recipes/types";

interface SearchResult {
  query: string;
  recipes: ExternalRecipeSummary[];
}

const SEARCH_DELAY = 400;
const MIN_SEARCH_LENGTH = 2;
const MAX_SEARCH_LENGTH = 100;

/**
 * Searches for external recipes after the user stops typing.
 *
 * @param query - The user's search.
 * @returns Matching recipes and loading status.
 */
export function useExternalRecipeSearch(query: string) {
  const [result, setResult] = useState<SearchResult | null>(null);

  const searchQuery = query.trim().toLowerCase();

  const canSearch =
    searchQuery.length >= MIN_SEARCH_LENGTH &&
    searchQuery.length <= MAX_SEARCH_LENGTH;

  const currentResult =
    canSearch && result?.query === searchQuery ? result : null;

  const recipes = currentResult?.recipes ?? [];
  const loading = canSearch && currentResult === null;

  useEffect(() => {
    if (!canSearch) return;

    const controller = new AbortController();

    /**
     * Loads external recipes matching the current search.
     */
    async function loadRecipes() {
      try {
        const recipes = await searchExternalRecipes(
          searchQuery,
          controller.signal,
        );

        if (controller.signal.aborted) return;

        setResult({
          query: searchQuery,
          recipes,
        });
      } catch {
        if (controller.signal.aborted) return;

        setResult({
          query: searchQuery,
          recipes: [],
        });
      }
    }

    const timeout = setTimeout(loadRecipes, SEARCH_DELAY);

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [searchQuery, canSearch]);

  return { recipes, loading };
}
