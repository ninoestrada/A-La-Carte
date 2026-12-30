/**
 * À La Carte's homepage.
 * Loads public recipes, external recipes, and recipes created by the signed-in user.
 */

import RecipeBrowser from "@/components/RecipeBrowser";
import { estimateRecipeCosts } from "@/lib/pricing/estimateRecipeCosts";
import { loadExternalRecipes } from "@/lib/recipes/externalRecipes";
import type { LocalRecipeSummary } from "@/lib/recipes/types";
import { createClient } from "@/lib/supabase/server";

/**
 * Loads recipes and displays the homepage.
 *
 * @returns The homepage with available recipes.
 */
export default async function HomePage() {
  const supabase = await createClient();

  const [publicRecipesResult, externalRecipesResult] = await Promise.all([
    supabase
      .from("recipes")
      .select(
        `
          id,
          title,
          image_url,
          cuisine,
          cook_time_minutes,
          servings,
          dietary_tags,
          recipe_ingredients (
            name,
            quantity,
            unit
          )
        `,
      )
      .eq("is_public", true)
      .order("created_at", { ascending: false }),
    loadExternalRecipes(),
  ]);

  const { data: recipes, error: publicRecipesError } = publicRecipesResult;

  if (publicRecipesError) {
    return <p>Error loading recipes: {publicRecipesError.message}</p>;
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError && authError.name !== "AuthSessionMissingError") {
    console.error("Error checking authentication:", authError);
  }

  let myRecipes: LocalRecipeSummary[] = [];
  let myRecipesLoadError = false;

  if (user) {
    const { data, error: myRecipesError } = await supabase
      .from("recipes")
      .select(
        `
          id,
          title,
          image_url,
          cuisine,
          cook_time_minutes,
          servings,
          dietary_tags,
          recipe_ingredients (
            name,
            quantity,
            unit
          )
        `,
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (myRecipesError) {
      console.error("Error loading My Recipes:", myRecipesError);

      myRecipesLoadError = true;
    } else {
      myRecipes = (data ?? []).map((recipe) => ({
        ...recipe,
        source: "local",
      }));
    }
  }

  const publicRecipes: LocalRecipeSummary[] = (recipes ?? []).map((recipe) => ({
    ...recipe,
    source: "local",
  }));

  const pricedRecipes = await estimateRecipeCosts(supabase, [
    ...publicRecipes,
    ...myRecipes,
  ]);

  const pricedPublicRecipes = pricedRecipes.slice(0, publicRecipes.length);
  const pricedMyRecipes = pricedRecipes.slice(publicRecipes.length);

  const allRecipes = [...pricedPublicRecipes, ...externalRecipesResult.recipes];

  return (
    <RecipeBrowser
      recipes={allRecipes}
      myRecipes={pricedMyRecipes}
      isSignedIn={!!user}
      myRecipesLoadError={myRecipesLoadError}
    />
  );
}
