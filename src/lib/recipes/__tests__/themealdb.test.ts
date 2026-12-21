/**
 * À La Carte's TheMealDB tests.
 * Checks that recipe information loads and is handled correctly.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getMealById,
  getMealCategories,
  getMealsByCategory,
  getMealsByCuisine,
  searchMeals,
} from "../themealdb";

vi.mock("server-only", () => ({}));

const mealSummary = {
  idMeal: "52771",
  strMeal: "Spicy Arrabiata Penne",
  strMealThumb: "https://example.com/pasta.jpg",
};

const meal = {
  ...mealSummary,
  strArea: "Italian",
  strCategory: "Vegetarian",
  strInstructions: "Cook the pasta and prepare the sauce.",
  strIngredient1: " Penne Rigate ",
  strMeasure1: " 1 pound ",
  strIngredient2: "Olive Oil",
  strMeasure2: "1/4 cup",
  strIngredient3: "",
  strMeasure3: "",
  strIngredient4: "Salt",
  strMeasure4: null,
  strYoutube: null,
  strSource: null,
};

const fetchMock = vi.fn<typeof fetch>();

/**
 * Creates a sample response from TheMealDB.
 *
 * @param data - The information to return.
 * @returns The response used in the test.
 */
function createResponse(data: unknown): Response {
  return Response.json(data);
}

beforeEach(() => {
  vi.stubEnv("THEMEALDB_API_KEY", "test-key");
  vi.stubGlobal("fetch", fetchMock);

  fetchMock.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("TheMealDB recipe retrieval", () => {
  it("searches for recipes by name and converts their information", async () => {
    fetchMock.mockResolvedValue(createResponse({ meals: [meal] }));

    const recipes = await searchMeals("Arrabiata");

    expect(fetchMock).toHaveBeenCalledWith(
      new URL(
        "https://www.themealdb.com/api/json/v1/test-key/search.php?s=Arrabiata",
      ),
      expect.objectContaining({
        signal: expect.any(AbortSignal),
      }),
    );

    expect(recipes).toEqual([
      {
        id: "52771",
        source: "themealdb",
        title: "Spicy Arrabiata Penne",
        image_url: "https://example.com/pasta.jpg",
        cuisine: "Italian",
        category: "Vegetarian",
        cook_time_minutes: null,
        dietary_tags: ["Vegetarian"],
        estimated_cost: null,
        recipe_ingredients: [
          { name: "Penne Rigate", quantity: "1 pound" },
          { name: "Olive Oil", quantity: "1/4 cup" },
          { name: "Salt", quantity: null },
        ],
        instructions: "Cook the pasta and prepare the sauce.",
        servings: null,
        video_url: null,
        source_url: null,
      },
    ]);
  });

  it("retrieves all available recipe categories", async () => {
    fetchMock.mockResolvedValue(
      createResponse({
        meals: [
          { strCategory: "Chicken" },
          { strCategory: "Seafood" },
          { strCategory: "Vegetarian" },
        ],
      }),
    );

    const categories = await getMealCategories();

    expect(fetchMock).toHaveBeenCalledWith(
      new URL("https://www.themealdb.com/api/json/v1/test-key/list.php?c=list"),
      expect.any(Object),
    );

    expect(categories).toEqual(["Chicken", "Seafood", "Vegetarian"]);
  });

  it("retrieves recipes by cuisine", async () => {
    fetchMock.mockResolvedValue(createResponse({ meals: [mealSummary] }));

    const recipes = await getMealsByCuisine("Italian");

    expect(fetchMock).toHaveBeenCalledWith(
      new URL(
        "https://www.themealdb.com/api/json/v1/test-key/filter.php?a=Italian",
      ),
      expect.any(Object),
    );

    expect(recipes).toEqual([
      expect.objectContaining({
        id: "52771",
        source: "themealdb",
        cuisine: "Italian",
        category: null,
        dietary_tags: null,
        recipe_ingredients: [],
      }),
    ]);
  });

  it("uses consistent cuisine names", async () => {
    fetchMock.mockResolvedValue(
      createResponse({
        meals: [
          { ...meal, strArea: "United States" },
          { ...meal, strArea: "United Kingdom" },
          { ...meal, strArea: "Italy" },
          { ...meal, strArea: "Italian" },
        ],
      }),
    );

    const recipes = await searchMeals("Pasta");

    expect(recipes.map((recipe) => recipe.cuisine)).toEqual([
      "American",
      "British",
      "Italian",
      "Italian",
    ]);
  });

  it("retrieves recipes by category and preserves available cuisine and dietary information", async () => {
    fetchMock.mockResolvedValue(
      createResponse({
        meals: [
          {
            ...mealSummary,
            strArea: "Italian",
          },
        ],
      }),
    );

    const recipes = await getMealsByCategory("Vegetarian");

    expect(fetchMock).toHaveBeenCalledWith(
      new URL(
        "https://www.themealdb.com/api/json/v1/test-key/filter.php?c=Vegetarian",
      ),
      expect.any(Object),
    );

    expect(recipes).toEqual([
      expect.objectContaining({
        id: "52771",
        source: "themealdb",
        cuisine: "Italian",
        category: "Vegetarian",
        dietary_tags: ["Vegetarian"],
      }),
    ]);
  });

  it("preserves the Vegan dietary tag", async () => {
    fetchMock.mockResolvedValue(
      createResponse({
        meals: [
          {
            ...meal,
            strCategory: "Vegan",
          },
        ],
      }),
    );

    const recipe = await getMealById("52771");

    expect(recipe?.dietary_tags).toEqual(["Vegan"]);
  });

  it("retrieves a recipe by ID and handles missing information", async () => {
    fetchMock.mockResolvedValue(
      createResponse({
        meals: [
          {
            idMeal: "52771",
            strMeal: "Spicy Arrabiata Penne",
          },
        ],
      }),
    );

    const recipe = await getMealById("52771");

    expect(fetchMock).toHaveBeenCalledWith(
      new URL(
        "https://www.themealdb.com/api/json/v1/test-key/lookup.php?i=52771",
      ),
      expect.any(Object),
    );

    expect(recipe).toEqual({
      id: "52771",
      source: "themealdb",
      title: "Spicy Arrabiata Penne",
      image_url: "",
      cuisine: null,
      category: null,
      cook_time_minutes: null,
      dietary_tags: null,
      estimated_cost: null,
      recipe_ingredients: [],
      instructions: null,
      servings: null,
      video_url: null,
      source_url: null,
    });
  });

  it("returns an empty array when no recipes match", async () => {
    fetchMock.mockResolvedValue(createResponse({ meals: null }));

    await expect(searchMeals("Unknown")).resolves.toEqual([]);
  });

  it("returns null when a recipe cannot be found", async () => {
    fetchMock.mockResolvedValue(createResponse({ meals: null }));

    await expect(getMealById("999999")).resolves.toBeNull();
  });
});

describe("TheMealDB error handling", () => {
  it("handles a missing API key", async () => {
    vi.stubEnv("THEMEALDB_API_KEY", "");

    await expect(searchMeals("Pasta")).rejects.toThrow(
      "TheMealDB API key is missing.",
    );

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("handles a failed connection", async () => {
    fetchMock.mockRejectedValue(new Error("Connection failed"));

    await expect(searchMeals("Pasta")).rejects.toThrow(
      "Unable to connect to TheMealDB.",
    );
  });

  it("handles a request timeout", async () => {
    const controller = new AbortController();

    vi.spyOn(AbortSignal, "timeout").mockReturnValue(controller.signal);

    fetchMock.mockImplementation(async () => {
      controller.abort();

      throw new Error("Request timed out");
    });

    await expect(searchMeals("Pasta")).rejects.toThrow(
      "TheMealDB request timed out.",
    );
  });

  it("handles an unsuccessful HTTP response", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 503 }));

    await expect(searchMeals("Pasta")).rejects.toThrow(
      "Unable to retrieve recipes from TheMealDB.",
    );
  });

  it("handles an unreadable response", async () => {
    fetchMock.mockResolvedValue(new Response("Invalid JSON"));

    await expect(searchMeals("Pasta")).rejects.toThrow(
      "TheMealDB returned an unreadable response.",
    );
  });

  it("rejects invalid recipe information", async () => {
    fetchMock.mockResolvedValue(
      createResponse({
        meals: [{ idMeal: "52771", strMeal: null }],
      }),
    );

    await expect(searchMeals("Pasta")).rejects.toThrow(
      "TheMealDB returned invalid recipe information.",
    );
  });
});
