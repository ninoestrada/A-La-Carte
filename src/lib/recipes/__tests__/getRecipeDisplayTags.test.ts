/**
 * À La Carte's recipe display tag tests.
 * Checks that categories and dietary tags are displayed without duplicates.
 */

import { describe, expect, it } from "vitest";

import { getRecipeDisplayTags } from "../getRecipeDisplayTags";

describe("getRecipeDisplayTags", () => {
  it("combines the category and dietary tags", () => {
    expect(getRecipeDisplayTags("Dessert", ["Gluten-Free"])).toEqual([
      "Dessert",
      "Gluten-Free",
    ]);
  });

  it("does not repeat tags with different capitalization", () => {
    expect(getRecipeDisplayTags("Vegetarian", ["vegetarian"])).toEqual([
      "Vegetarian",
    ]);
  });

  it("preserves available tags when other information is missing", () => {
    expect(getRecipeDisplayTags("Seafood", null)).toEqual(["Seafood"]);

    expect(getRecipeDisplayTags(undefined, ["Dairy-Free"])).toEqual([
      "Dairy-Free",
    ]);
  });

  it("ignores missing and empty tags", () => {
    expect(getRecipeDisplayTags(null, null)).toEqual([]);
    expect(getRecipeDisplayTags(" ", ["", " "])).toEqual([]);
  });
});
