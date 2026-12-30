/**
 * À La Carte's external recipe search.
 * Finds matching recipes from TheMealDB and calculates estimated recipe costs.
 */

import { NextResponse } from "next/server";

import { estimateRecipeCosts } from "@/lib/pricing/estimateRecipeCosts";
import {
  getMealsByCategory,
  getMealsByCuisine,
  getMealsByIngredient,
  searchMeals,
} from "@/lib/recipes/themealdb";
import type { ExternalRecipeSummary } from "@/lib/recipes/types";
import { createClient } from "@/lib/supabase/server";

/**
 * Searches TheMealDB for matching recipes.
 *
 * @param request - The request containing the search query.
 * @returns The matching recipes or an error message.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim() ?? "";

  if (query.length < 2) {
    return NextResponse.json([]);
  }

  if (query.length > 100) {
    return NextResponse.json(
      { error: "Search query is too long." },
      { status: 400 },
    );
  }

  const results = await Promise.allSettled([
    searchMeals(query),
    getMealsByIngredient(query),
    getMealsByCuisine(query),
    getMealsByCategory(query),
  ]);

  const recipes = new Map<string, ExternalRecipeSummary>();
  let successfulRequests = 0;

  for (const result of results) {
    if (result.status === "rejected") {
      console.error("Unable to search TheMealDB:", result.reason);
      continue;
    }

    successfulRequests++;

    for (const recipe of result.value) {
      const existingRecipe = recipes.get(recipe.id);

      if (existingRecipe) {
        recipes.set(recipe.id, {
          ...existingRecipe,
          image_url: existingRecipe.image_url || recipe.image_url,
          cuisine: existingRecipe.cuisine ?? recipe.cuisine,
          category: existingRecipe.category ?? recipe.category,
          dietary_tags: existingRecipe.dietary_tags ?? recipe.dietary_tags,
        });
      } else {
        recipes.set(recipe.id, recipe);
      }
    }
  }

  if (successfulRequests === 0) {
    return NextResponse.json(
      { error: "Unable to search external recipes." },
      { status: 502 },
    );
  }

  const matchingRecipes = [...recipes.values()];

  if (!matchingRecipes.some((recipe) => recipe.recipe_ingredients.length > 0)) {
    return NextResponse.json(matchingRecipes);
  }

  try {
    const supabase = await createClient();
    const pricedRecipes = await estimateRecipeCosts(supabase, matchingRecipes);

    return NextResponse.json(pricedRecipes);
  } catch (error) {
    console.error("Unable to load recipe pricing:", error);

    return NextResponse.json(matchingRecipes);
  }
}
