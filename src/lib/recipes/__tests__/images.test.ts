/**
 * À La Carte's recipe photo tests.
 * Verifies photo handling for local and external recipes.
 */

import { describe, expect, it } from "vitest";

import { getRecipeImage } from "@/lib/recipes/images";
import type {
  ExternalRecipeSummary,
  LocalRecipeSummary,
} from "@/lib/recipes/types";

const localRecipe: LocalRecipeSummary = {
  id: "local-recipe-1",
  source: "local",
  title: "Pasta",
  image_url: "",
  cuisine: "Italian",
  cook_time_minutes: 25,
  servings: null,
  dietary_tags: null,
  recipe_ingredients: [],
};

const externalRecipe: ExternalRecipeSummary = {
  id: "52771",
  source: "themealdb",
  title: "Spicy Arrabiata Penne",
  image_url: "",
  cuisine: "Italian",
  cook_time_minutes: null,
  servings: null,
  dietary_tags: null,
  recipe_ingredients: [],
};

describe("getRecipeImage", () => {
  it("returns the HTTPS photo URL for a local recipe", () => {
    const imageUrl = "https://example.com/pasta.jpg";

    expect(
      getRecipeImage({
        ...localRecipe,
        image_url: imageUrl,
      }),
    ).toBe(imageUrl);
  });

  it("returns the local photo route for a stored photo", () => {
    expect(
      getRecipeImage({
        ...localRecipe,
        image_url: "recipes/pasta.jpg",
      }),
    ).toBe("/api/recipes/local-recipe-1/image");
  });

  it("returns an empty string when a local recipe has no photo", () => {
    expect(getRecipeImage(localRecipe)).toBe("");
  });

  it("returns the HTTPS photo URL for an external recipe", () => {
    const imageUrl = "https://example.com/arrabiata.jpg";

    expect(
      getRecipeImage({
        ...externalRecipe,
        image_url: imageUrl,
      }),
    ).toBe(imageUrl);
  });

  it("returns an empty string when an external recipe has no photo", () => {
    expect(getRecipeImage(externalRecipe)).toBe("");
  });

  it("does not use the local photo route for an external recipe", () => {
    expect(
      getRecipeImage({
        ...externalRecipe,
        image_url: "recipes/arrabiata.jpg",
      }),
    ).toBe("");
  });

  it("does not accept an HTTP photo URL from an external recipe", () => {
    expect(
      getRecipeImage({
        ...externalRecipe,
        image_url: "http://example.com/arrabiata.jpg",
      }),
    ).toBe("");
  });
});
