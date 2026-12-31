/**
 * À La Carte's ingredient matching function.
 * Matches recipe ingredients with supported grocery price categories.
 */

import {
  BLS_INGREDIENTS,
  OPEN_PRICES_INGREDIENTS,
} from "./ingredientPriceSources";

const INGREDIENT_ALIASES = new Map<string, string>([
  ["all purpose flour", "all-purpose flour"],
  ["chicken breasts", "chicken breast"],
  ["egg", "eggs"],
  ["onion", "onions"],
  ["plain flour", "all-purpose flour"],
  ["tomato", "tomatoes"],
]);

const INGREDIENT_NAMES = new Set<string>([
  ...BLS_INGREDIENTS.map((ingredient) => ingredient.name),
  ...OPEN_PRICES_INGREDIENTS.map((ingredient) => ingredient.name),
]);

/**
 * Matches a recipe ingredient with a supported grocery price category.
 *
 * @param name - The recipe ingredient name.
 * @returns The matching ingredient name, or null if no match is found.
 */
export function matchIngredient(name: string): string | null {
  const normalizedName = name
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

  const ingredientName =
    INGREDIENT_ALIASES.get(normalizedName) ?? normalizedName;

  return INGREDIENT_NAMES.has(ingredientName) ? ingredientName : null;
}
