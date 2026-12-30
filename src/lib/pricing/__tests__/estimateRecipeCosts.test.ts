/**
 * Tests À La Carte's recipe pricing integration.
 * Verifies cost estimates, shared grocery prices, and pricing failures.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { RecipeSummary } from "@/lib/recipes/types";

import { estimateRecipeCosts } from "../estimateRecipeCosts";
import { retrieveGroceryPrices } from "../retrieveGroceryPrices";
import type { IngredientUnitPrice } from "../types";

vi.mock("../retrieveGroceryPrices", () => ({
  retrieveGroceryPrices: vi.fn(),
}));

const SUPABASE_CLIENT = {} as SupabaseClient;

const GROCERY_PRICES = new Map<string, IngredientUnitPrice>([
  [
    "chicken breast",
    {
      ingredientName: "chicken breast",
      unit: "g",
      unitPrice: 0.01,
    },
  ],
  [
    "eggs",
    {
      ingredientName: "eggs",
      unit: "unit",
      unitPrice: 0.25,
    },
  ],
  [
    "olive oil",
    {
      ingredientName: "olive oil",
      unit: "ml",
      unitPrice: 0.02,
    },
  ],
]);

const RECIPE: RecipeSummary = {
  id: "52803",
  source: "themealdb",
  title: "Chicken and Eggs",
  image_url: "",
  cuisine: "British",
  category: "Chicken",
  cook_time_minutes: null,
  servings: 2,
  dietary_tags: null,
  estimated_cost: null,
  recipe_ingredients: [
    {
      name: "Chicken Breast",
      quantity: "200",
      unit: "g",
    },
    {
      name: "Egg",
      quantity: "2",
      unit: null,
    },
    {
      name: "Olive Oil",
      quantity: "1 tablespoon",
    },
  ],
};

const RECIPE_WITHOUT_INGREDIENTS: RecipeSummary = {
  ...RECIPE,
  id: "12345",
  title: "Beef Stew",
  servings: null,
  recipe_ingredients: [],
};

beforeEach(() => {
  vi.resetAllMocks();

  vi.mocked(retrieveGroceryPrices).mockResolvedValue(GROCERY_PRICES);
});

describe("estimateRecipeCosts", () => {
  it("returns an empty collection without retrieving grocery prices", async () => {
    const recipes = await estimateRecipeCosts(SUPABASE_CLIENT, []);

    expect(recipes).toEqual([]);
    expect(retrieveGroceryPrices).not.toHaveBeenCalled();
  });

  it("returns recipes without estimates when ingredients are unavailable", async () => {
    const recipes = await estimateRecipeCosts(SUPABASE_CLIENT, [
      RECIPE_WITHOUT_INGREDIENTS,
    ]);

    expect(recipes).toEqual([RECIPE_WITHOUT_INGREDIENTS]);
    expect(retrieveGroceryPrices).not.toHaveBeenCalled();
  });

  it("calculates estimated costs and preserves recipe information", async () => {
    const recipes = await estimateRecipeCosts(SUPABASE_CLIENT, [RECIPE]);

    expect(recipes).toEqual([
      {
        ...RECIPE,
        estimated_cost: {
          status: "complete",
          totalCost: 2.8,
          knownSubtotal: 2.8,
          costPerServing: 1.4,
          servings: 2,
          ingredientCount: 3,
          pricedIngredientCount: 3,
          unpricedIngredients: [],
        },
      },
    ]);

    expect(RECIPE.estimated_cost).toBeNull();
  });

  it("retrieves grocery prices once for multiple recipes", async () => {
    const anotherRecipe: RecipeSummary = {
      ...RECIPE,
      id: "67890",
      title: "Chicken and Olive Oil",
      servings: 4,
      recipe_ingredients: [
        {
          name: "Chicken Breast",
          quantity: "400",
          unit: "g",
        },
        {
          name: "Olive Oil",
          quantity: "2 tablespoons",
          unit: null,
        },
      ],
    };

    const recipes = await estimateRecipeCosts(SUPABASE_CLIENT, [
      RECIPE,
      anotherRecipe,
    ]);

    expect(retrieveGroceryPrices).toHaveBeenCalledTimes(1);
    expect(retrieveGroceryPrices).toHaveBeenCalledWith(SUPABASE_CLIENT);

    expect(recipes[0].estimated_cost?.totalCost).toBe(2.8);
    expect(recipes[1].estimated_cost?.totalCost).toBe(4.59);
    expect(recipes[1].estimated_cost?.costPerServing).toBe(1.15);
  });

  it("calculates costs only for recipes with ingredients", async () => {
    const recipes = await estimateRecipeCosts(SUPABASE_CLIENT, [
      RECIPE,
      RECIPE_WITHOUT_INGREDIENTS,
    ]);

    expect(recipes[0].estimated_cost?.status).toBe("complete");
    expect(recipes[0].estimated_cost?.totalCost).toBe(2.8);
    expect(recipes[1]).toEqual(RECIPE_WITHOUT_INGREDIENTS);
    expect(retrieveGroceryPrices).toHaveBeenCalledTimes(1);
  });

  it("preserves partial estimates when some ingredients cannot be priced", async () => {
    const recipe: RecipeSummary = {
      ...RECIPE,
      recipe_ingredients: [
        ...RECIPE.recipe_ingredients,
        {
          name: "Garlic",
          quantity: "2",
          unit: "cloves",
        },
      ],
    };

    const recipes = await estimateRecipeCosts(SUPABASE_CLIENT, [recipe]);

    expect(recipes[0].estimated_cost).toMatchObject({
      status: "partial",
      totalCost: null,
      knownSubtotal: 2.8,
      costPerServing: null,
      ingredientCount: 4,
      pricedIngredientCount: 3,
    });
  });

  it("preserves recipes when grocery price retrieval fails", async () => {
    vi.mocked(retrieveGroceryPrices).mockRejectedValue(
      new Error("Unable to retrieve grocery prices."),
    );

    const recipes = await estimateRecipeCosts(SUPABASE_CLIENT, [
      RECIPE,
      RECIPE_WITHOUT_INGREDIENTS,
    ]);

    expect(recipes).toEqual([RECIPE, RECIPE_WITHOUT_INGREDIENTS]);
  });
});
