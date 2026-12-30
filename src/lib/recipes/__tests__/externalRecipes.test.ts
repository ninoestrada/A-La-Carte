/**
 * À La Carte's external recipe tests.
 * Checks that recipes load correctly without duplicates.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { loadExternalRecipes } from "../externalRecipes";
import {
  getMealCategories,
  getMealsByCategory,
  getMealsByCuisine,
} from "../themealdb";
import type { ExternalRecipeSummary } from "../types";

vi.mock("server-only", () => ({}));

vi.mock("../themealdb", () => ({
  getMealCategories: vi.fn(),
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
  servings: null,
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

const getMealCategoriesMock = vi.mocked(getMealCategories);
const getMealsByCategoryMock = vi.mocked(getMealsByCategory);
const getMealsByCuisineMock = vi.mocked(getMealsByCuisine);

beforeEach(() => {
  vi.resetAllMocks();

  getMealCategoriesMock.mockResolvedValue(["Vegetarian"]);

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

  it("loads recipes from all available categories", async () => {
    getMealCategoriesMock.mockResolvedValue([
      "Vegetarian",
      "Chicken",
      "Seafood",
    ]);

    const chickenRecipe: ExternalRecipeSummary = {
      ...italianRecipe,
      id: "10001",
      title: "Chicken Curry",
      category: "Chicken",
    };

    const seafoodRecipe: ExternalRecipeSummary = {
      ...italianRecipe,
      id: "10002",
      title: "Grilled Salmon",
      category: "Seafood",
    };

    getMealsByCuisineMock.mockResolvedValue([]);

    getMealsByCategoryMock
      .mockResolvedValueOnce([vegetarianRecipe])
      .mockResolvedValueOnce([chickenRecipe])
      .mockResolvedValueOnce([seafoodRecipe]);

    const result = await loadExternalRecipes();

    expect(getMealsByCategoryMock).toHaveBeenCalledTimes(3);
    expect(getMealsByCategoryMock).toHaveBeenCalledWith("Vegetarian");
    expect(getMealsByCategoryMock).toHaveBeenCalledWith("Chicken");
    expect(getMealsByCategoryMock).toHaveBeenCalledWith("Seafood");

    expect(result).toEqual({
      recipes: [vegetarianRecipe, chickenRecipe, seafoodRecipe],
      loadError: false,
    });
  });

  it("keeps available recipes when categories cannot be loaded", async () => {
    getMealCategoriesMock.mockRejectedValue(
      new Error("Unable to load categories."),
    );

    getMealsByCuisineMock.mockResolvedValue([italianRecipe]);
    getMealsByCategoryMock.mockResolvedValue([anotherVegetarianRecipe]);

    const result = await loadExternalRecipes();

    expect(result).toEqual({
      recipes: [italianRecipe, anotherVegetarianRecipe],
      loadError: true,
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
