/**
 * À La Carte's recipe browser.
 * Organizes local and external recipes into sections and handles recipe searches.
 */

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import CreateRecipeModal from "@/components/CreateRecipeModal";
import Navbar from "@/components/Navbar";
import RecipeMenu from "@/components/RecipeMenu";
import { useExternalRecipeSearch } from "@/hooks/useExternalRecipeSearch";
import type { RecipeSummary } from "@/lib/recipes/types";

interface RecipeBrowserProps {
  recipes: RecipeSummary[];
  myRecipes: RecipeSummary[];
  isSignedIn: boolean;
  myRecipesLoadError: boolean;
}

type View = "menu" | "gallery";

/**
 * Displays recipe sections and handles recipe browsing and searching.
 *
 * @param props - The available recipes and sign-in information.
 * @returns The recipe browser.
 */
export default function RecipeBrowser({
  recipes,
  myRecipes,
  isSignedIn,
  myRecipesLoadError,
}: RecipeBrowserProps) {
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [searchOpened, setSearchOpened] = useState(false);
  const [createRecipeOpened, setCreateRecipeOpened] = useState(false);
  const [globalView, setGlobalView] = useState<View>("menu");
  const [viewOverrides, setViewOverrides] = useState<Record<string, View>>({});

  const normalizedSearch = search.trim().toLowerCase();

  const {
    recipes: externalSearchResults,
    loading: searchLoading,
    loadError: searchLoadError,
  } = useExternalRecipeSearch(search);

  const searchableRecipes = [
    ...new Map(
      [...recipes, ...myRecipes].map((recipe) => [
        `${recipe.source}:${recipe.id}`,
        recipe,
      ]),
    ).values(),
  ];

  const matchingRecipes = searchableRecipes.filter((recipe) => {
    const titleMatches = recipe.title.toLowerCase().includes(normalizedSearch);

    const cuisineMatches =
      recipe.cuisine?.toLowerCase().includes(normalizedSearch) ?? false;

    const categoryMatches =
      recipe.category?.toLowerCase().includes(normalizedSearch) ?? false;

    const ingredientMatches = recipe.recipe_ingredients.some((ingredient) =>
      ingredient.name.toLowerCase().includes(normalizedSearch),
    );

    return (
      titleMatches || cuisineMatches || categoryMatches || ingredientMatches
    );
  });

  const searchResults = [
    ...new Map(
      [...matchingRecipes, ...externalSearchResults].map((recipe) => [
        `${recipe.source}:${recipe.id}`,
        recipe,
      ]),
    ).values(),
  ];

  const italianRecipes = recipes.filter(
    (recipe) => recipe.cuisine?.toLowerCase() === "italian",
  );

  const quickRecipes = recipes.filter((recipe) => {
    if (recipe.cook_time_minutes !== null) {
      return recipe.cook_time_minutes <= 30;
    }

    if (recipe.source !== "themealdb") {
      return false;
    }

    const titleTime = recipe.title.match(/^(\d+)[-\s]+(?:minutes?|mins?)\b/i);

    return titleTime !== null && Number(titleTime[1]) <= 30;
  });

  const vegetarianRecipes = recipes.filter(
    (recipe) =>
      recipe.dietary_tags?.some((tag) => tag.toLowerCase() === "vegetarian") ||
      recipe.category?.toLowerCase() === "vegetarian",
  );

  const categories = [
    ...new Set(
      recipes
        .map((recipe) => recipe.category?.trim())
        .filter((category): category is string => Boolean(category)),
    ),
  ].sort((first, second) => first.localeCompare(second));

  const categorySections = categories
    .filter((category) => category.toLowerCase() !== "vegetarian")
    .map((category) => ({
      id: `category-${category.toLowerCase().replace(/\s+/g, "-")}`,
      title: category,
      recipes: recipes.filter(
        (recipe) => recipe.category?.toLowerCase() === category.toLowerCase(),
      ),
    }));

  const sections = [
    ...(isSignedIn && !myRecipesLoadError && myRecipes.length > 0
      ? [{ id: "my-recipes", title: "My Recipes", recipes: myRecipes }]
      : []),
    { id: "quick", title: "Quick & Easy", recipes: quickRecipes },
    { id: "italian", title: "Italian", recipes: italianRecipes },
    { id: "vegetarian", title: "Vegetarian", recipes: vegetarianRecipes },
    ...categorySections,
  ];

  /**
   * Changes the view for all recipe sections.
   *
   * @param view - The selected menu or gallery view.
   */
  function changeGlobalView(view: View) {
    setGlobalView(view);
    setViewOverrides({});
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        padding: "32px 16px 64px",
        backgroundColor: "#ececec",
      }}
    >
      {isSignedIn && myRecipesLoadError && (
        <p>Unable to load My Recipes. Please try again later.</p>
      )}

      {isSignedIn && !myRecipesLoadError && myRecipes.length === 0 && (
        <p>You haven&apos;t created any recipes yet.</p>
      )}

      <RecipeMenu
        sections={sections}
        globalView={globalView}
        viewOverrides={viewOverrides}
        onGlobalViewChange={changeGlobalView}
        onSectionViewChange={(id, view) =>
          setViewOverrides((previous) => ({
            ...previous,
            [id]: view,
          }))
        }
        navigation={
          <Navbar
            search={search}
            setSearch={setSearch}
            searchOpened={searchOpened}
            setSearchOpened={setSearchOpened}
            onCreateRecipe={() => setCreateRecipeOpened(true)}
          />
        }
        searchQuery={search.trim()}
        searchResults={searchResults}
        searchLoading={searchLoading}
        searchLoadError={searchLoadError}
      />

      <CreateRecipeModal
        opened={createRecipeOpened}
        onClose={() => setCreateRecipeOpened(false)}
        onSuccess={() => {
          setCreateRecipeOpened(false);
          router.refresh();
        }}
      />
    </main>
  );
}
