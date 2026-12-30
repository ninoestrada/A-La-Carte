/**
 * À La Carte's shared pricing types.
 * Defines the information used to calculate estimated recipe costs.
 */

export type IngredientUnitPrice = {
  ingredientName: string;
  unit: PriceUnit;
  unitPrice: number;
};

export type PriceUnit = "g" | "ml" | "unit";

export type RecipeCostEstimate = {
  status: "complete" | "partial" | "unavailable";
  totalCost: number | null;
  knownSubtotal: number | null;
  costPerServing: number | null;
  servings: number | null;
  ingredientCount: number;
  pricedIngredientCount: number;
  unpricedIngredients: UnpricedIngredient[];
};

export type RecipeCostIngredient = {
  name: string;
  quantity: string | null;
  unit: string | null;
};

export type UnpricedIngredient = {
  name: string;
  reason: UnpricedReason;
};

export type UnpricedReason =
  | "missing-price"
  | "missing-quantity"
  | "unmatched-ingredient"
  | "unsupported-unit";
