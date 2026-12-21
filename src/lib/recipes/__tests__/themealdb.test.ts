/**
 * À La Carte's TheMealDB tests.
 * Checks that recipes, cuisines, and categories load correctly.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getMealById,
  getMealCategories,
  getMealsByCategory,
  getMealsByCuisine,
  getMealsByIngredient,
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

const cuisines = [
  { strCountry: "Argentina", strArea: "Argentine" },
  { strCountry: "Brazil", strArea: "Brazilian" },
  { strCountry: "Colombia", strArea: "Colombian" },
  { strCountry: "France", strArea: "French" },
  { strCountry: "Italy", strArea: "Italian" },
  { strCountry: "Japan", strArea: "Japanese" },
  { strCountry: "Mexico", strArea: "Mexican" },
  { strCountry: "Netherlands", strArea: "Dutch" },
  { strCountry: "Nicaragua", strArea: "Nicaraguan" },
  { strCountry: "South Korea", strArea: "South Korean" },
  { strCountry: "United Kingdom", strArea: "British" },
  { strCountry: "United States", strArea: "American" },
  { strCountry: "Venezuela", strArea: "Venezuelan" },
];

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

  fetchMock.mockImplementation(async (input) => {
    const url = new URL(String(input));

    if (
      url.pathname.endsWith("/list.php") &&
      url.searchParams.get("a") === "list"
    ) {
      return createResponse({ meals: cuisines });
    }

    throw new Error("Unexpected request.");
  });

  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("TheMealDB recipe retrieval", () => {
  it("searches for recipes by name and converts their information", async () => {
    fetchMock.mockResolvedValueOnce(createResponse({ meals: [meal] }));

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
    fetchMock.mockResolvedValueOnce(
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
    fetchMock.mockResolvedValueOnce(createResponse({ meals: [mealSummary] }));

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

  it("uses cuisine names provided by TheMealDB", async () => {
    fetchMock.mockResolvedValueOnce(
      createResponse({
        meals: cuisines.map((cuisine) => ({
          ...meal,
          strArea: cuisine.strCountry,
        })),
      }),
    );

    const recipes = await searchMeals("Pasta");

    expect(recipes.map((recipe) => recipe.cuisine)).toEqual([
      "Argentinian",
      "Brazilian",
      "Colombian",
      "French",
      "Italian",
      "Japanese",
      "Mexican",
      "Dutch",
      "Nicaraguan",
      "South Korean",
      "British",
      "American",
      "Venezuelan",
    ]);

    expect(fetchMock).toHaveBeenCalledWith(
      new URL("https://www.themealdb.com/api/json/v1/test-key/list.php?a=list"),
      expect.objectContaining({
        next: { revalidate: 86400 },
      }),
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("recognizes new countries without requiring changes to the code", async () => {
    fetchMock
      .mockResolvedValueOnce(
        createResponse({
          meals: [
            { ...meal, strArea: "Honduras" },
            { ...meal, strArea: "Italian" },
          ],
        }),
      )
      .mockResolvedValueOnce(
        createResponse({
          meals: [
            { strCountry: "Honduras", strArea: "Honduran" },
            { strCountry: "Italy", strArea: "Italian" },
          ],
        }),
      );

    const recipes = await searchMeals("Dinner");

    expect(recipes.map((recipe) => recipe.cuisine)).toEqual([
      "Honduran",
      "Italian",
    ]);
  });

  it("retrieves recipes using either a country or cuisine name", async () => {
    fetchMock.mockResolvedValueOnce(createResponse({ meals: [mealSummary] }));

    const countryRecipes = await getMealsByCuisine("Japan");

    fetchMock.mockResolvedValueOnce(createResponse({ meals: [mealSummary] }));

    const cuisineRecipes = await getMealsByCuisine("Japanese");

    expect(countryRecipes[0].cuisine).toBe("Japanese");
    expect(cuisineRecipes[0].cuisine).toBe("Japanese");

    expect(fetchMock).toHaveBeenCalledWith(
      new URL(
        "https://www.themealdb.com/api/json/v1/test-key/filter.php?a=Japan",
      ),
      expect.any(Object),
    );

    expect(fetchMock).toHaveBeenCalledWith(
      new URL(
        "https://www.themealdb.com/api/json/v1/test-key/filter.php?a=Japanese",
      ),
      expect.any(Object),
    );
  });

  it("retrieves recipes by category and preserves available cuisine and dietary information", async () => {
    fetchMock.mockResolvedValueOnce(
      createResponse({
        meals: [
          {
            ...mealSummary,
            strArea: "Italy",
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

  it("retrieves recipes by ingredient and uses the correct cuisine name", async () => {
    fetchMock.mockResolvedValueOnce(
      createResponse({
        meals: [
          {
            ...mealSummary,
            strArea: "Colombia",
          },
        ],
      }),
    );

    const recipes = await getMealsByIngredient("Olive Oil");

    expect(fetchMock).toHaveBeenCalledWith(
      new URL(
        "https://www.themealdb.com/api/json/v1/test-key/filter.php?i=Olive_Oil",
      ),
      expect.any(Object),
    );

    expect(recipes[0].cuisine).toBe("Colombian");
  });

  it("uses the country name when the cuisine is missing", async () => {
    fetchMock.mockResolvedValueOnce(
      createResponse({
        meals: [
          {
            ...meal,
            strArea: null,
            strCountry: "Venezuela",
          },
        ],
      }),
    );

    const recipe = await getMealById("52771");

    expect(recipe?.cuisine).toBe("Venezuelan");
  });

  it("preserves the Vegan dietary tag", async () => {
    fetchMock.mockResolvedValueOnce(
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
    fetchMock.mockResolvedValueOnce(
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
    fetchMock.mockResolvedValueOnce(createResponse({ meals: null }));

    await expect(searchMeals("Unknown")).resolves.toEqual([]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns null when a recipe cannot be found", async () => {
    fetchMock.mockResolvedValueOnce(createResponse({ meals: null }));

    await expect(getMealById("999999")).resolves.toBeNull();
  });
});

describe("TheMealDB error handling", () => {
  it("keeps recipes available when the cuisine list cannot be loaded", async () => {
    fetchMock
      .mockResolvedValueOnce(
        createResponse({
          meals: [
            { ...meal, strArea: "United States" },
            { ...meal, strArea: "Colombia" },
          ],
        }),
      )
      .mockRejectedValueOnce(new Error("Connection failed"));

    const recipes = await searchMeals("Dinner");

    expect(recipes).toHaveLength(2);
    expect(recipes[0].cuisine).toBe("American");
    expect(recipes[1].cuisine).toBe("Colombia");
  });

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
