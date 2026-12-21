/**
 * À La Carte's TheMealDB integration.
 * Loads recipes, cuisines, and categories from TheMealDB.
 */

import "server-only";

import { z } from "zod";

import type {
  ExternalRecipeDetails,
  ExternalRecipeIngredient,
  ExternalRecipeSummary,
} from "./types";

const MealSummarySchema = z.object({
  idMeal: z.string().trim().min(1),
  strMeal: z.string().trim().min(1),
  strMealThumb: z.string().nullish(),
  strArea: z.string().nullish(),
  strCountry: z.string().nullish(),
  strCategory: z.string().nullish(),
});

const MealSchema = MealSummarySchema.extend({
  strInstructions: z.string().nullish(),
  strYoutube: z.string().nullish(),
  strSource: z.string().nullish(),
}).catchall(z.unknown());

const MealResponseSchema = z.object({
  meals: z.array(MealSchema).nullable(),
});

const MealSummaryResponseSchema = z.object({
  meals: z.array(MealSummarySchema).nullable(),
});

const MealCategoriesResponseSchema = z.object({
  meals: z
    .array(
      z.object({
        strCategory: z.string().trim().min(1),
      }),
    )
    .nullable(),
});

const MealCuisinesResponseSchema = z.object({
  meals: z
    .array(
      z.object({
        strArea: z.string().trim().min(1),
        strCountry: z.string().nullish(),
      }),
    )
    .nullable(),
});

type MealSummary = z.infer<typeof MealSummarySchema>;
type Meal = z.infer<typeof MealSchema>;

const THEMEALDB_API_URL = "https://www.themealdb.com/api/json/v1";
const REQUEST_TIMEOUT = 5000;
const MAX_INGREDIENTS = 20;
const CUISINE_REFRESH_INTERVAL = 86400;

const FALLBACK_CUISINE_NAMES = new Map<string, string>([
  ["argentina", "Argentinian"],
  ["argentine", "Argentinian"],
  ["argentinian", "Argentinian"],
  ["france", "French"],
  ["italy", "Italian"],
  ["japan", "Japanese"],
  ["mexico", "Mexican"],
  ["norway", "Norwegian"],
  ["united kingdom", "British"],
  ["united states", "American"],
  ["venezuela", "Venezuelan"],
]);

/**
 * Removes extra spaces from recipe information.
 *
 * @param value - The original information.
 * @returns The cleaned text or null if unavailable.
 */
function cleanText(value: unknown): string | null {
  return typeof value === "string" ? value.trim() || null : null;
}

/**
 * Uses the cuisine name instead of the country name.
 *
 * @param cuisine - The original country or cuisine name.
 * @param cuisineNames - The available cuisine names.
 * @returns The cuisine name, if available.
 */
function formatCuisine(
  cuisine: string | null,
  cuisineNames: ReadonlyMap<string, string>,
): string | null {
  if (!cuisine) {
    return null;
  }

  return cuisineNames.get(cuisine.toLowerCase()) ?? cuisine;
}

/**
 * Gets dietary tags from the recipe category.
 *
 * @param category - The recipe category.
 * @returns The available dietary tags or null.
 */
function getDietaryTags(category: string | null): string[] | null {
  switch (category?.toLowerCase()) {
    case "vegetarian":
      return ["Vegetarian"];
    case "vegan":
      return ["Vegan"];
    default:
      return null;
  }
}

/**
 * Gets ingredient names and quantities from a recipe.
 *
 * @param meal - The recipe from TheMealDB.
 * @returns The recipe ingredients.
 */
function getMealIngredients(meal: Meal): ExternalRecipeIngredient[] {
  const ingredients: ExternalRecipeIngredient[] = [];

  for (let number = 1; number <= MAX_INGREDIENTS; number++) {
    const name = cleanText(meal[`strIngredient${number}`]);
    const quantity = cleanText(meal[`strMeasure${number}`]);

    if (!name) {
      continue;
    }

    ingredients.push({
      name,
      quantity,
    });
  }

  return ingredients;
}

/**
 * Prepares a recipe summary for À La Carte.
 *
 * @param meal - The recipe information from TheMealDB.
 * @param cuisineNames - The available cuisine names.
 * @param cuisine - The recipe's cuisine, if known.
 * @param category - The recipe's category, if known.
 * @returns The recipe summary used by À La Carte.
 */
function convertMealSummary(
  meal: MealSummary,
  cuisineNames: ReadonlyMap<string, string>,
  cuisine: string | null = null,
  category: string | null = null,
): ExternalRecipeSummary {
  const recipeCuisine = formatCuisine(
    cleanText(meal.strArea) ?? cleanText(meal.strCountry) ?? cleanText(cuisine),
    cuisineNames,
  );

  const recipeCategory = cleanText(meal.strCategory) ?? cleanText(category);

  return {
    id: meal.idMeal,
    source: "themealdb",
    title: meal.strMeal,
    image_url: cleanText(meal.strMealThumb) ?? "",
    cuisine: recipeCuisine,
    category: recipeCategory,
    cook_time_minutes: null,
    dietary_tags: getDietaryTags(recipeCategory),
    estimated_cost: null,
    recipe_ingredients: [],
  };
}

/**
 * Prepares a full recipe for À La Carte.
 *
 * @param meal - The recipe information from TheMealDB.
 * @param cuisineNames - The available cuisine names.
 * @returns The full recipe used by À La Carte.
 */
function convertMealDetails(
  meal: Meal,
  cuisineNames: ReadonlyMap<string, string>,
): ExternalRecipeDetails {
  return {
    ...convertMealSummary(meal, cuisineNames),
    recipe_ingredients: getMealIngredients(meal),
    instructions: cleanText(meal.strInstructions),
    servings: null,
    video_url: cleanText(meal.strYoutube),
    source_url: cleanText(meal.strSource),
  };
}

/**
 * Loads information from TheMealDB and checks the response.
 *
 * @param endpoint - Where to send the request.
 * @param parameters - The information to include in the request.
 * @param schema - The rules for checking the response.
 * @param refreshInterval - How long to keep the response, in seconds.
 * @returns The information returned by TheMealDB.
 */
async function fetchMeals<T>(
  endpoint: string,
  parameters: Record<string, string>,
  schema: z.ZodType<T>,
  refreshInterval?: number,
): Promise<T> {
  const apiKey = process.env.THEMEALDB_API_KEY;

  if (!apiKey) {
    throw new Error("TheMealDB API key is missing.");
  }

  const url = new URL(`${THEMEALDB_API_URL}/${apiKey}/${endpoint}`);

  url.search = new URLSearchParams(parameters).toString();

  const signal = AbortSignal.timeout(REQUEST_TIMEOUT);

  let response: Response;

  try {
    response = await fetch(url, {
      signal,
      ...(refreshInterval !== undefined
        ? { next: { revalidate: refreshInterval } }
        : {}),
    });
  } catch {
    if (signal.aborted) {
      throw new Error("TheMealDB request timed out.");
    }

    throw new Error("Unable to connect to TheMealDB.");
  }

  if (!response.ok) {
    throw new Error("Unable to retrieve recipes from TheMealDB.");
  }

  let data: unknown;

  try {
    data = await response.json();
  } catch {
    if (signal.aborted) {
      throw new Error("TheMealDB request timed out.");
    }

    throw new Error("TheMealDB returned an unreadable response.");
  }

  const result = schema.safeParse(data);

  if (!result.success) {
    throw new Error("TheMealDB returned invalid recipe information.");
  }

  return result.data;
}

/**
 * Loads country and cuisine names from TheMealDB.
 *
 * @returns The available country and cuisine names.
 */
async function getCuisineNames(): Promise<Map<string, string>> {
  const cuisineNames = new Map(FALLBACK_CUISINE_NAMES);

  try {
    const response = await fetchMeals(
      "list.php",
      { a: "list" },
      MealCuisinesResponseSchema,
      CUISINE_REFRESH_INTERVAL,
    );

    for (const cuisine of response.meals ?? []) {
      const country = cleanText(cuisine.strCountry);

      const cuisineName =
        FALLBACK_CUISINE_NAMES.get(cuisine.strArea.toLowerCase()) ??
        cuisine.strArea;

      cuisineNames.set(cuisine.strArea.toLowerCase(), cuisineName);

      if (country) {
        cuisineNames.set(country.toLowerCase(), cuisineName);
      }
    }
  } catch (error) {
    console.error("Unable to load cuisine names:", error);
  }

  return cuisineNames;
}

/**
 * Loads cuisine names only when needed.
 *
 * @param meals - The available recipes.
 * @param cuisine - The cuisine used to find the recipes, if known.
 * @returns The available cuisine names.
 */
async function getRecipeCuisineNames(
  meals: MealSummary[],
  cuisine: string | null = null,
): Promise<ReadonlyMap<string, string>> {
  const hasCuisine =
    meals.length > 0 &&
    (Boolean(cleanText(cuisine)) ||
      meals.some(
        (meal) => cleanText(meal.strArea) || cleanText(meal.strCountry),
      ));

  return hasCuisine ? getCuisineNames() : FALLBACK_CUISINE_NAMES;
}

/**
 * Searches TheMealDB for recipes by name.
 *
 * @param name - The recipe name to search for.
 * @returns The matching recipes.
 */
export async function searchMeals(
  name: string,
): Promise<ExternalRecipeDetails[]> {
  const response = await fetchMeals(
    "search.php",
    { s: name },
    MealResponseSchema,
  );

  const meals = response.meals ?? [];
  const cuisineNames = await getRecipeCuisineNames(meals);

  return meals.map((meal) => convertMealDetails(meal, cuisineNames));
}

/**
 * Loads all available recipe categories from TheMealDB.
 *
 * @returns The available category names.
 */
export async function getMealCategories(): Promise<string[]> {
  const response = await fetchMeals(
    "list.php",
    { c: "list" },
    MealCategoriesResponseSchema,
  );

  return (response.meals ?? []).map((category) => category.strCategory);
}

/**
 * Retrieves recipes from a specific cuisine.
 *
 * @param cuisine - The country or cuisine to search for.
 * @returns The matching recipe summaries.
 */
export async function getMealsByCuisine(
  cuisine: string,
): Promise<ExternalRecipeSummary[]> {
  const response = await fetchMeals(
    "filter.php",
    { a: cuisine },
    MealSummaryResponseSchema,
  );

  const meals = response.meals ?? [];
  const cuisineNames = await getRecipeCuisineNames(meals, cuisine);

  return meals.map((meal) => convertMealSummary(meal, cuisineNames, cuisine));
}

/**
 * Retrieves recipes from a specific category.
 *
 * @param category - The recipe category to search for.
 * @returns The matching recipe summaries.
 */
export async function getMealsByCategory(
  category: string,
): Promise<ExternalRecipeSummary[]> {
  const response = await fetchMeals(
    "filter.php",
    { c: category },
    MealSummaryResponseSchema,
  );

  const meals = response.meals ?? [];
  const cuisineNames = await getRecipeCuisineNames(meals);

  return meals.map((meal) =>
    convertMealSummary(meal, cuisineNames, null, category),
  );
}

/**
 * Retrieves recipes that contain a specific ingredient.
 *
 * @param ingredient - The ingredient to search for.
 * @returns The matching recipe summaries.
 */
export async function getMealsByIngredient(
  ingredient: string,
): Promise<ExternalRecipeSummary[]> {
  const response = await fetchMeals(
    "filter.php",
    { i: ingredient.trim().replace(/\s+/g, "_") },
    MealSummaryResponseSchema,
  );

  const meals = response.meals ?? [];
  const cuisineNames = await getRecipeCuisineNames(meals);

  return meals.map((meal) => convertMealSummary(meal, cuisineNames));
}

/**
 * Retrieves a recipe by its TheMealDB ID.
 *
 * @param id - The recipe ID.
 * @returns The recipe or null if not found.
 */
export async function getMealById(
  id: string,
): Promise<ExternalRecipeDetails | null> {
  const response = await fetchMeals(
    "lookup.php",
    { i: id },
    MealResponseSchema,
  );

  const meal = response.meals?.[0];

  if (!meal) {
    return null;
  }

  const cuisineNames = await getRecipeCuisineNames([meal]);

  return convertMealDetails(meal, cuisineNames);
}
