/**
 * À La Carte's settled search hook.
 * Tracks when the user has stopped typing a search.
 */

import { useEffect, useState } from "react";

const SEARCH_DELAY = 400;

interface SearchState {
  query: string;
  settled: boolean;
}

/**
 * Checks whether the current search has settled.
 *
 * @param query - The user's search.
 * @returns Whether the user has stopped typing.
 */
export function useSettledSearch(query: string): boolean {
  const searchQuery = query.trim().toLowerCase();

  const [searchState, setSearchState] = useState<SearchState>({
    query: searchQuery,
    settled: false,
  });

  if (searchState.query !== searchQuery) {
    setSearchState({
      query: searchQuery,
      settled: false,
    });
  }

  useEffect(() => {
    if (!searchQuery) {
      return;
    }

    const timeout = setTimeout(() => {
      setSearchState({
        query: searchQuery,
        settled: true,
      });
    }, SEARCH_DELAY);

    return () => {
      clearTimeout(timeout);
    };
  }, [searchQuery]);

  return (
    Boolean(searchQuery) &&
    searchState.query === searchQuery &&
    searchState.settled
  );
}
