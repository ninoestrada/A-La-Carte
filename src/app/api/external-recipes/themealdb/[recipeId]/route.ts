/**
 * À La Carte's TheMealDB recipe API.
 * Retrieves recipe details and calculates estimated recipe costs.
 */

import { NextResponse } from "next/server";

import { estimateRecipeCosts } from "@/lib/pricing/estimateRecipeCosts";
import { getMealById } from "@/lib/recipes/themealdb";
import { createClient } from "@/lib/supabase/server";

interface RecipeRouteContext {
  params: Promise<{
    recipeId: string;
  }>;
}

/**
 * Retrieves a recipe from TheMealDB by its ID.
 *
 * @param request - The incoming request.
 * @param context - The requested recipe ID.
 * @returns The recipe details or an error response.
 */
export async function GET(request: Request, { params }: RecipeRouteContext) {
  const { recipeId } = await params;

  if (!/^\d+$/.test(recipeId)) {
    return NextResponse.json({ error: "Invalid recipe ID." }, { status: 400 });
  }

  try {
    const recipe = await getMealById(recipeId);

    if (!recipe) {
      return NextResponse.json({ error: "Recipe not found." }, { status: 404 });
    }

    try {
      const supabase = await createClient();
      const [pricedRecipe] = await estimateRecipeCosts(supabase, [recipe]);

      return NextResponse.json(pricedRecipe);
    } catch (error) {
      console.error("Unable to load recipe pricing:", error);

      return NextResponse.json(recipe);
    }
  } catch (error) {
    console.error("Unable to load TheMealDB recipe:", error);

    return NextResponse.json(
      { error: "Unable to load recipe details." },
      { status: 502 },
    );
  }
}
