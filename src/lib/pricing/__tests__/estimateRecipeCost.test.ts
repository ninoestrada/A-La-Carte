/**
 * Tests À La Carte's recipe cost estimation function.
 * Verifies recipe costs, costs per serving, and the handling
 * of ingredients without available prices.
 */

import { describe, expect, it } from "vitest";

import { calculateRecipeCost } from "../estimateRecipeCost";

import type { IngredientUnitPrice, RecipeCostIngredient } from "../types";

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

const RECIPE_INGREDIENTS: RecipeCostIngredient[] = [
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
    unit: null,
  },
];

describe("calculateRecipeCost", () => {
  describe("complete estimates", () => {
    it("calculates the total cost and cost per serving", () => {
      const estimate = calculateRecipeCost(
        RECIPE_INGREDIENTS,
        GROCERY_PRICES,
        2,
      );

      expect(estimate).toEqual({
        status: "complete",
        totalCost: 2.8,
        knownSubtotal: 2.8,
        costPerServing: 1.4,
        servings: 2,
        ingredientCount: 3,
        pricedIngredientCount: 3,
        unpricedIngredients: [],
      });
    });

    it("calculates the total cost without a serving size", () => {
      const estimate = calculateRecipeCost(RECIPE_INGREDIENTS, GROCERY_PRICES);

      expect(estimate.status).toBe("complete");
      expect(estimate.totalCost).toBe(2.8);
      expect(estimate.costPerServing).toBeNull();
      expect(estimate.servings).toBeNull();
    });

    it("rounds costs after adding all ingredient prices", () => {
      const prices = new Map<string, IngredientUnitPrice>([
        [
          "eggs",
          {
            ingredientName: "eggs",
            unit: "unit",
            unitPrice: 0.254,
          },
        ],
      ]);

      const ingredients: RecipeCostIngredient[] = [
        { name: "eggs", quantity: "1", unit: null },
        { name: "eggs", quantity: "1", unit: null },
      ];

      const estimate = calculateRecipeCost(ingredients, prices, 2);

      expect(estimate.totalCost).toBe(0.51);
      expect(estimate.costPerServing).toBe(0.25);
    });
  });

  describe("partial estimates", () => {
    it("returns the known subtotal when an ingredient cannot be priced", () => {
      const ingredients: RecipeCostIngredient[] = [
        ...RECIPE_INGREDIENTS,
        { name: "garlic", quantity: "2", unit: "cloves" },
      ];

      const estimate = calculateRecipeCost(ingredients, GROCERY_PRICES, 2);

      expect(estimate).toEqual({
        status: "partial",
        totalCost: null,
        knownSubtotal: 2.8,
        costPerServing: null,
        servings: 2,
        ingredientCount: 4,
        pricedIngredientCount: 3,
        unpricedIngredients: [
          {
            name: "garlic",
            reason: "unmatched-ingredient",
          },
        ],
      });
    });
  });

  describe("unavailable estimates", () => {
    it("returns an unavailable estimate for an empty recipe", () => {
      const estimate = calculateRecipeCost([], GROCERY_PRICES);

      expect(estimate.status).toBe("unavailable");
      expect(estimate.totalCost).toBeNull();
      expect(estimate.knownSubtotal).toBeNull();
      expect(estimate.costPerServing).toBeNull();
      expect(estimate.ingredientCount).toBe(0);
      expect(estimate.pricedIngredientCount).toBe(0);
      expect(estimate.unpricedIngredients).toEqual([]);
    });

    it("returns an unavailable estimate when no prices are available", () => {
      const estimate = calculateRecipeCost(RECIPE_INGREDIENTS, new Map(), 2);

      expect(estimate.status).toBe("unavailable");
      expect(estimate.totalCost).toBeNull();
      expect(estimate.knownSubtotal).toBeNull();
      expect(estimate.costPerServing).toBeNull();
      expect(estimate.pricedIngredientCount).toBe(0);
      expect(estimate.unpricedIngredients).toHaveLength(3);
    });
  });

  describe("unpriced ingredients", () => {
    it("identifies ingredients that cannot be priced and explains why", () => {
      const ingredients: RecipeCostIngredient[] = [
        { name: "garlic", quantity: "2", unit: "cloves" },
        { name: "eggs", quantity: null, unit: null },
        { name: "butter", quantity: "100", unit: "g" },
        { name: "chicken breast", quantity: "1", unit: "cup" },
      ];

      const estimate = calculateRecipeCost(ingredients, GROCERY_PRICES);

      expect(estimate.status).toBe("unavailable");
      expect(estimate.unpricedIngredients).toEqual([
        { name: "garlic", reason: "unmatched-ingredient" },
        { name: "eggs", reason: "missing-quantity" },
        { name: "butter", reason: "missing-price" },
        { name: "chicken breast", reason: "unsupported-unit" },
      ]);
    });

    it.each([0, -1, NaN, Infinity])(
      "rejects an invalid grocery price: %s",
      (unitPrice) => {
        const prices = new Map<string, IngredientUnitPrice>([
          [
            "eggs",
            {
              ingredientName: "eggs",
              unit: "unit",
              unitPrice,
            },
          ],
        ]);

        const estimate = calculateRecipeCost(
          [{ name: "eggs", quantity: "2", unit: null }],
          prices,
        );

        expect(estimate.status).toBe("unavailable");
        expect(estimate.unpricedIngredients).toEqual([
          { name: "eggs", reason: "missing-price" },
        ]);
      },
    );
  });

  describe("invalid serving sizes", () => {
    it.each([0, -1, 1.5, NaN, Infinity])(
      "does not calculate a cost per serving for %s servings",
      (servings) => {
        const estimate = calculateRecipeCost(
          RECIPE_INGREDIENTS,
          GROCERY_PRICES,
          servings,
        );

        expect(estimate.status).toBe("complete");
        expect(estimate.totalCost).toBe(2.8);
        expect(estimate.servings).toBeNull();
        expect(estimate.costPerServing).toBeNull();
      },
    );
  });
});
