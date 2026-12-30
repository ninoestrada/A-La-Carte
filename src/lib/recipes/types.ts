/**
 * À La Carte's shared recipe types.
 * Defines the information used for local and external recipes.
 */

import type { RecipeCostEstimate } from "@/lib/pricing/types";

export type RecipeSource = "local" | "themealdb";

export interface RecipeIngredient {
  name: string;
  quantity?: string | null;
  unit?: string | null;
}

export interface RecipeSummary {
  id: string;
  source: RecipeSource;
  title: string;
  image_url: string;
  cuisine: string | null;
  category?: string | null;
  cook_time_minutes: number | null;
  servings: number | null;
  dietary_tags: string[] | null;
  estimated_cost?: RecipeCostEstimate | null;
  recipe_ingredients: RecipeIngredient[];
}

export type LocalRecipeSummary = RecipeSummary & {
  source: "local";
};

export type ExternalRecipeSummary = RecipeSummary & {
  source: "themealdb";
};

export interface ExternalRecipeIngredient extends RecipeIngredient {
  quantity: string | null;
}

export interface ExternalRecipeDetails extends ExternalRecipeSummary {
  recipe_ingredients: ExternalRecipeIngredient[];
  instructions: string | null;
  video_url: string | null;
  source_url: string | null;
}
