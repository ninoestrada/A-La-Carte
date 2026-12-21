/**
 * À La Carte's external recipe tests.
 * Checks that recipes are not repeated and that available recipes are kept when requests fail.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { loadExternalRecipes } from "../externalRecipes";
import { getMealsByCategory, getMealsByCuisine } from "../themealdb";
import type { ExternalRecipeSummary } from "../types";

vi.mock("server-only", () => ({}));

vi.mock("../themealdb", () => ({
  getMealsByCategory: vi.fn(),
  getMealsByCuisine: vi.fn(),
}));

const italianRecipe: ExternalRecipeSummary = {
  id: "52771",
  source: "themealdb",
  title: "Spicy Arrabiata Penne",
  image_url: "https://example.com/pasta.jpg",
  cuisine: "Italian",
  category: null,
  cook_time_minutes: null,
  dietary_tags: null,
  estimated_cost: null,
  recipe_ingredients: [],
};

const vegetarianRecipe: ExternalRecipeSummary = {
  ...italianRecipe,
  cuisine: null,
  category: "Vegetarian",
  dietary_tags: ["Vegetarian"],
};

const anotherVegetarianRecipe: ExternalRecipeSummary = {
  ...vegetarianRecipe,
  id: "52807",
  title: "Vegetable Curry",
};

const getMealsByCuisineMock = vi.mocked(getMealsByCuisine);
const getMealsByCategoryMock = vi.mocked(getMealsByCategory);

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("loadExternalRecipes", () => {
  it("combines recipes without duplicates and preserves their information", async () => {
    getMealsByCuisineMock.mockResolvedValue([italianRecipe]);

    getMealsByCategoryMock.mockResolvedValue([
      vegetarianRecipe,
      anotherVegetarianRecipe,
    ]);

    const result = await loadExternalRecipes();

    expect(getMealsByCuisineMock).toHaveBeenCalledWith("Italian");
    expect(getMealsByCategoryMock).toHaveBeenCalledWith("Vegetarian");

    expect(result).toEqual({
      recipes: [
        {
          ...italianRecipe,
          category: "Vegetarian",
          dietary_tags: ["Vegetarian"],
        },
        anotherVegetarianRecipe,
      ],
      loadError: false,
    });
  });

  it("keeps vegetarian recipes when the Italian request fails", async () => {
    getMealsByCuisineMock.mockRejectedValue(
      new Error("Unable to load Italian recipes."),
    );

    getMealsByCategoryMock.mockResolvedValue([vegetarianRecipe]);

    const result = await loadExternalRecipes();

    expect(result).toEqual({
      recipes: [vegetarianRecipe],
      loadError: true,
    });
  });

  it("keeps Italian recipes when the vegetarian request fails", async () => {
    getMealsByCuisineMock.mockResolvedValue([italianRecipe]);

    getMealsByCategoryMock.mockRejectedValue(
      new Error("Unable to load vegetarian recipes."),
    );

    const result = await loadExternalRecipes();

    expect(result).toEqual({
      recipes: [italianRecipe],
      loadError: true,
    });
  });

  it("reports a loading failure when both requests fail", async () => {
    getMealsByCuisineMock.mockRejectedValue(
      new Error("Unable to load Italian recipes."),
    );

    getMealsByCategoryMock.mockRejectedValue(
      new Error("Unable to load vegetarian recipes."),
    );

    const result = await loadExternalRecipes();

    expect(result).toEqual({
      recipes: [],
      loadError: true,
    });
  });
});
