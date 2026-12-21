/**
 * À La Carte's TheMealDB integration.
 * Loads recipes and categories from TheMealDB.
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

type MealSummary = z.infer<typeof MealSummarySchema>;
type Meal = z.infer<typeof MealSchema>;

const THEMEALDB_API_URL = "https://www.themealdb.com/api/json/v1";
const REQUEST_TIMEOUT = 5000;
const MAX_INGREDIENTS = 20;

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
 * Converts country names into consistent cuisine names.
 *
 * @param cuisine - The original cuisine name.
 * @returns The formatted cuisine name.
 */
function formatCuisine(cuisine: string | null): string | null {
  if (!cuisine) {
    return null;
  }

  const cuisineNames: Record<string, string> = {
    france: "French",
    italy: "Italian",
    japan: "Japanese",
    mexico: "Mexican",
    norway: "Norwegian",
    "united kingdom": "British",
    "united states": "American",
  };

  return cuisineNames[cuisine.toLowerCase()] ?? cuisine;
}

/**
 * Gets dietary tags from TheMealDB's recipe category.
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
 * @param meal - The TheMealDB recipe.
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
 * @param cuisine - The recipe's cuisine, if known.
 * @param category - The recipe's category, if known.
 * @returns The recipe summary used by À La Carte.
 */
function convertMealSummary(
  meal: MealSummary,
  cuisine: string | null = null,
  category: string | null = null,
): ExternalRecipeSummary {
  const recipeCuisine = formatCuisine(
    cleanText(meal.strArea) ?? cleanText(cuisine),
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
 * Converts a full TheMealDB recipe into À La Carte's recipe format.
 *
 * @param meal - The TheMealDB recipe.
 * @returns The converted recipe details.
 */
function convertMealDetails(meal: Meal): ExternalRecipeDetails {
  return {
    ...convertMealSummary(meal, meal.strArea ?? null, meal.strCategory ?? null),
    recipe_ingredients: getMealIngredients(meal),
    instructions: cleanText(meal.strInstructions),
    servings: null,
    video_url: cleanText(meal.strYoutube),
    source_url: cleanText(meal.strSource),
  };
}

/**
 * Requests recipe information from TheMealDB and checks that it is valid.
 *
 * @param endpoint - Where to send the request.
 * @param parameters - The information to include in the request.
 * @param schema - The rules for checking the returned information.
 * @returns The recipe information after it passes the checks.
 */
async function fetchMeals<T>(
  endpoint: string,
  parameters: Record<string, string>,
  schema: z.ZodType<T>,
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
    response = await fetch(url, { signal });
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

  return (response.meals ?? []).map(convertMealDetails);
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
 * @param cuisine - The cuisine to search for.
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

  return (response.meals ?? []).map((meal) =>
    convertMealSummary(meal, cuisine),
  );
}

/**
 * Retrieves recipes from a specific category.
 *
 * @param category - The category to search for.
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

  return (response.meals ?? []).map((meal) =>
    convertMealSummary(meal, null, category),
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

  return (response.meals ?? []).map((meal) => convertMealSummary(meal));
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

  return meal ? convertMealDetails(meal) : null;
}
