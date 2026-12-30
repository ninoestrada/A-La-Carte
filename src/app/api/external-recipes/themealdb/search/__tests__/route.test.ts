/**
 * Tests À La Carte's external recipe search API.
 * Checks combined search results, repeated recipes, and failed requests.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  getMealsByCategory,
  getMealsByCuisine,
  getMealsByIngredient,
  searchMeals,
} from "@/lib/recipes/themealdb";

import { GET } from "../route";

vi.mock("@/lib/recipes/themealdb", () => ({
  getMealsByCategory: vi.fn(),
  getMealsByCuisine: vi.fn(),
  getMealsByIngredient: vi.fn(),
  searchMeals: vi.fn(),
}));

const recipe = {
  id: "52803",
  source: "themealdb" as const,
  title: "Beef Wellington",
  image_url: "",
  cuisine: "British",
  category: "Beef",
  cook_time_minutes: null,
  servings: null,
  dietary_tags: null,
  estimated_cost: null,
  recipe_ingredients: [],
};

beforeEach(() => {
  vi.resetAllMocks();

  vi.mocked(searchMeals).mockResolvedValue([]);
  vi.mocked(getMealsByIngredient).mockResolvedValue([]);
  vi.mocked(getMealsByCuisine).mockResolvedValue([]);
  vi.mocked(getMealsByCategory).mockResolvedValue([]);
});

describe("External recipe search API", () => {
  it("searches by name, ingredient, cuisine, and category", async () => {
    const request = new Request(
      "http://localhost/api/external-recipes/themealdb/search?q=Beef",
    );

    await GET(request);

    expect(searchMeals).toHaveBeenCalledWith("Beef");
    expect(getMealsByIngredient).toHaveBeenCalledWith("Beef");
    expect(getMealsByCuisine).toHaveBeenCalledWith("Beef");
    expect(getMealsByCategory).toHaveBeenCalledWith("Beef");
  });

  it("combines results without repeating recipes", async () => {
    const anotherRecipe = {
      ...recipe,
      id: "12345",
      title: "Beef Stew",
    };

    vi.mocked(getMealsByIngredient).mockResolvedValue([recipe]);
    vi.mocked(getMealsByCategory).mockResolvedValue([recipe, anotherRecipe]);

    const response = await GET(
      new Request(
        "http://localhost/api/external-recipes/themealdb/search?q=Beef",
      ),
    );

    expect(await response.json()).toEqual([recipe, anotherRecipe]);
  });

  it("keeps available recipes when one request fails", async () => {
    vi.mocked(searchMeals).mockRejectedValue(new Error("Request failed"));
    vi.mocked(getMealsByCategory).mockResolvedValue([recipe]);

    const response = await GET(
      new Request(
        "http://localhost/api/external-recipes/themealdb/search?q=Beef",
      ),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([recipe]);
  });

  it("returns an error when all search requests fail", async () => {
    const error = new Error("Request failed");

    vi.mocked(searchMeals).mockRejectedValue(error);
    vi.mocked(getMealsByIngredient).mockRejectedValue(error);
    vi.mocked(getMealsByCuisine).mockRejectedValue(error);
    vi.mocked(getMealsByCategory).mockRejectedValue(error);

    const response = await GET(
      new Request(
        "http://localhost/api/external-recipes/themealdb/search?q=Beef",
      ),
    );

    expect(response.status).toBe(502);
  });
});
