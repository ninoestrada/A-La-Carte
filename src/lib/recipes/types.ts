/**
 * À La Carte's shared recipe types.
 * Defines the information used for local and external recipes.
 */

export type RecipeSource = "local" | "themealdb";

export interface RecipeIngredient {
  name: string;
}

export interface RecipeSummary {
  id: string;
  source: RecipeSource;
  title: string;
  image_url: string;
  cuisine: string | null;
  category?: string | null;
  cook_time_minutes: number | null;
  dietary_tags: string[] | null;
  estimated_cost?: number | null;
  recipe_ingredients: RecipeIngredient[];
}

export type LocalRecipeSummary = RecipeSummary & {
  source: "local";
};

export type ExternalRecipeSummary = RecipeSummary & {
  source: "themealdb";
};
