/**
 * À La Carte's TheMealDB recipe API.
 * Retrieves ingredients, instructions, and other recipe details from TheMealDB.
 */

import { NextResponse } from "next/server";

import { getMealById } from "@/lib/recipes/themealdb";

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

    return NextResponse.json(recipe);
  } catch (error) {
    console.error("Unable to load TheMealDB recipe:", error);

    return NextResponse.json(
      { error: "Unable to load recipe details." },
      { status: 502 },
    );
  }
}
