/**
 * À La Carte's external recipe loading tests.
 * Checks that recipe details load correctly and failed requests are handled.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchExternalRecipe } from "../fetchExternalRecipe";
import type { ExternalRecipeDetails } from "../types";

const recipe: ExternalRecipeDetails = {
  id: "52771",
  source: "themealdb",
  title: "Spicy Arrabiata Penne",
  image_url: "https://example.com/pasta.jpg",
  cuisine: "Italian",
  category: "Vegetarian",
  cook_time_minutes: null,
  dietary_tags: null,
  estimated_cost: null,
  recipe_ingredients: [
    {
      name: "Penne rigate",
      quantity: "1 pound",
    },
  ],
  instructions: "Boil the pasta. Prepare the sauce.",
  servings: null,
  video_url: null,
  source_url: null,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchExternalRecipe", () => {
  it("loads the requested recipe details", async () => {
    const controller = new AbortController();

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(recipe), {
        status: 200,
      }),
    );

    vi.stubGlobal("fetch", fetchMock);

    await expect(
      fetchExternalRecipe("52771", controller.signal),
    ).resolves.toEqual(recipe);

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/external-recipes/themealdb/52771",
      {
        signal: controller.signal,
        cache: "no-store",
      },
    );
  });

  it("throws an error when recipe details cannot be loaded", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 502 }));

    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchExternalRecipe("52771")).rejects.toThrow(
      "Unable to load external recipe details.",
    );
  });

  it("throws an error when the connection fails", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValue(new Error("Connection failed."));

    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchExternalRecipe("52771")).rejects.toThrow(
      "Connection failed.",
    );
  });
});
