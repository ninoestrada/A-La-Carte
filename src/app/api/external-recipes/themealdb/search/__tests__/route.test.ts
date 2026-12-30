/**
 * Tests À La Carte's external recipe search API.
 * Verifies search results, estimated recipe costs, and failed requests.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { estimateRecipeCosts } from "@/lib/pricing/estimateRecipeCosts";
import type { RecipeCostEstimate } from "@/lib/pricing/types";
import {
  getMealsByCategory,
  getMealsByCuisine,
  getMealsByIngredient,
  searchMeals,
} from "@/lib/recipes/themealdb";
import type { ExternalRecipeDetails } from "@/lib/recipes/types";
import { createClient } from "@/lib/supabase/server";

import { GET } from "../route";

vi.mock("@/lib/pricing/estimateRecipeCosts", () => ({
  estimateRecipeCosts: vi.fn(),
}));

vi.mock("@/lib/recipes/themealdb", () => ({
  getMealsByCategory: vi.fn(),
  getMealsByCuisine: vi.fn(),
  getMealsByIngredient: vi.fn(),
  searchMeals: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
}));

const SUPABASE_CLIENT = {} as SupabaseClient;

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

const recipeWithIngredients: ExternalRecipeDetails = {
  ...recipe,
  id: "52804",
  title: "Chicken and Eggs",
  category: "Chicken",
  recipe_ingredients: [
    {
      name: "Chicken Breast",
      quantity: "200 g",
    },
    {
      name: "Eggs",
      quantity: "2",
    },
  ],
  instructions: "Cook the chicken and eggs.",
  video_url: null,
  source_url: null,
};

const COST_ESTIMATE: RecipeCostEstimate = {
  status: "complete",
  totalCost: 2.5,
  knownSubtotal: 2.5,
  costPerServing: null,
  servings: null,
  ingredientCount: 2,
  pricedIngredientCount: 2,
  unpricedIngredients: [],
};

beforeEach(() => {
  vi.resetAllMocks();

  vi.mocked(searchMeals).mockResolvedValue([]);
  vi.mocked(getMealsByIngredient).mockResolvedValue([]);
  vi.mocked(getMealsByCuisine).mockResolvedValue([]);
  vi.mocked(getMealsByCategory).mockResolvedValue([]);
  vi.mocked(createClient).mockResolvedValue(SUPABASE_CLIENT);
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

  it("returns estimated costs for recipes with ingredients", async () => {
    const pricedRecipe = {
      ...recipeWithIngredients,
      estimated_cost: COST_ESTIMATE,
    };

    vi.mocked(searchMeals).mockResolvedValue([recipeWithIngredients]);
    vi.mocked(estimateRecipeCosts).mockResolvedValue([pricedRecipe]);

    const response = await GET(
      new Request(
        "http://localhost/api/external-recipes/themealdb/search?q=Chicken",
      ),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([pricedRecipe]);
    expect(estimateRecipeCosts).toHaveBeenCalledWith(SUPABASE_CLIENT, [
      recipeWithIngredients,
    ]);
  });

  it("skips pricing when recipes do not contain ingredients", async () => {
    vi.mocked(getMealsByCategory).mockResolvedValue([recipe]);

    const response = await GET(
      new Request(
        "http://localhost/api/external-recipes/themealdb/search?q=Beef",
      ),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([recipe]);
    expect(createClient).not.toHaveBeenCalled();
    expect(estimateRecipeCosts).not.toHaveBeenCalled();
  });

  it("prices combined search results without repeating recipes", async () => {
    const recipeSummary = {
      ...recipeWithIngredients,
      recipe_ingredients: [],
    };

    const pricedRecipe = {
      ...recipeWithIngredients,
      estimated_cost: COST_ESTIMATE,
    };

    vi.mocked(searchMeals).mockResolvedValue([recipeWithIngredients]);
    vi.mocked(getMealsByCategory).mockResolvedValue([recipeSummary, recipe]);
    vi.mocked(estimateRecipeCosts).mockResolvedValue([pricedRecipe, recipe]);

    const response = await GET(
      new Request(
        "http://localhost/api/external-recipes/themealdb/search?q=Chicken",
      ),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([pricedRecipe, recipe]);
    expect(estimateRecipeCosts).toHaveBeenCalledTimes(1);
    expect(estimateRecipeCosts).toHaveBeenCalledWith(SUPABASE_CLIENT, [
      recipeWithIngredients,
      recipe,
    ]);
  });

  it("preserves search results when pricing fails", async () => {
    vi.mocked(searchMeals).mockResolvedValue([recipeWithIngredients]);
    vi.mocked(estimateRecipeCosts).mockRejectedValue(
      new Error("Unable to estimate recipe costs."),
    );

    const response = await GET(
      new Request(
        "http://localhost/api/external-recipes/themealdb/search?q=Chicken",
      ),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([recipeWithIngredients]);
  });
});
