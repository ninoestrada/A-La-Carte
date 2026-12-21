/**
 * Tests À La Carte's external recipe search.
 * Checks search requests, returned recipes, and failed requests.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import { searchExternalRecipes } from "../searchExternalRecipes";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("searchExternalRecipes", () => {
  it("returns matching recipes", async () => {
    const recipes = [
      {
        id: "52803",
        source: "themealdb",
        title: "Beef Wellington",
      },
    ];

    const fetchMock = vi.fn().mockResolvedValue(Response.json(recipes));

    vi.stubGlobal("fetch", fetchMock);

    const signal = new AbortController().signal;

    await expect(
      searchExternalRecipes("Beef Wellington", signal),
    ).resolves.toEqual(recipes);

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/external-recipes/themealdb/search?q=Beef+Wellington",
      { signal },
    );
  });

  it("returns an empty list when no recipes match", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json([])));

    await expect(searchExternalRecipes("zzzzzzzz")).resolves.toEqual([]);
  });

  it("throws an error when the search fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(null, { status: 502 })),
    );

    await expect(searchExternalRecipes("Japanese")).rejects.toThrow(
      "Unable to search external recipes.",
    );
  });
});
