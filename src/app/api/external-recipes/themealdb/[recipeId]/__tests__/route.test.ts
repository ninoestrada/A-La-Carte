/**
 * Tests À La Carte's external recipe details API.
 * Verifies recipe retrieval, estimated recipe costs, and failed requests.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { estimateRecipeCosts } from "@/lib/pricing/estimateRecipeCosts";
import type { RecipeCostEstimate } from "@/lib/pricing/types";
import { getMealById } from "@/lib/recipes/themealdb";
import type { ExternalRecipeDetails } from "@/lib/recipes/types";
import { createClient } from "@/lib/supabase/server";

import { GET } from "../route";

vi.mock("@/lib/pricing/estimateRecipeCosts", () => ({
  estimateRecipeCosts: vi.fn(),
}));

vi.mock("@/lib/recipes/themealdb", () => ({
  getMealById: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
}));

const SUPABASE_CLIENT = {} as SupabaseClient;

const RECIPE: ExternalRecipeDetails = {
  id: "52804",
  source: "themealdb",
  title: "Chicken and Eggs",
  image_url: "",
  cuisine: "British",
  category: "Chicken",
  cook_time_minutes: null,
  servings: null,
  dietary_tags: null,
  estimated_cost: null,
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

/**
 * Sends a request to the external recipe details API.
 *
 * @param recipeId - The requested recipe ID.
 * @returns The API response.
 */
function requestRecipe(recipeId: string) {
  const request = new Request(
    `http://localhost/api/external-recipes/themealdb/${recipeId}`,
  );

  return GET(request, {
    params: Promise.resolve({ recipeId }),
  });
}

beforeEach(() => {
  vi.resetAllMocks();

  vi.mocked(getMealById).mockResolvedValue(RECIPE);
  vi.mocked(createClient).mockResolvedValue(SUPABASE_CLIENT);
});

describe("External recipe details API", () => {
  it("returns recipe details with estimated costs", async () => {
    const pricedRecipe = {
      ...RECIPE,
      estimated_cost: COST_ESTIMATE,
    };

    vi.mocked(estimateRecipeCosts).mockResolvedValue([pricedRecipe]);

    const response = await requestRecipe(RECIPE.id);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(pricedRecipe);
    expect(getMealById).toHaveBeenCalledWith(RECIPE.id);
    expect(estimateRecipeCosts).toHaveBeenCalledWith(SUPABASE_CLIENT, [RECIPE]);
  });

  it("returns an error for an invalid recipe ID", async () => {
    const response = await requestRecipe("invalid-id");

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Invalid recipe ID.",
    });
    expect(getMealById).not.toHaveBeenCalled();
    expect(createClient).not.toHaveBeenCalled();
    expect(estimateRecipeCosts).not.toHaveBeenCalled();
  });

  it("returns an error when the recipe is not found", async () => {
    vi.mocked(getMealById).mockResolvedValue(null);

    const response = await requestRecipe(RECIPE.id);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: "Recipe not found.",
    });
    expect(createClient).not.toHaveBeenCalled();
    expect(estimateRecipeCosts).not.toHaveBeenCalled();
  });

  it("returns an error when recipe retrieval fails", async () => {
    vi.mocked(getMealById).mockRejectedValue(
      new Error("Unable to retrieve recipe."),
    );

    const response = await requestRecipe(RECIPE.id);

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({
      error: "Unable to load recipe details.",
    });
    expect(estimateRecipeCosts).not.toHaveBeenCalled();
  });

  it("preserves recipe details when pricing fails", async () => {
    vi.mocked(estimateRecipeCosts).mockRejectedValue(
      new Error("Unable to estimate recipe costs."),
    );

    const response = await requestRecipe(RECIPE.id);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(RECIPE);
  });

  it("preserves recipe details when Supabase initialization fails", async () => {
    vi.mocked(createClient).mockRejectedValue(
      new Error("Unable to create Supabase client."),
    );

    const response = await requestRecipe(RECIPE.id);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(RECIPE);
    expect(estimateRecipeCosts).not.toHaveBeenCalled();
  });
});
