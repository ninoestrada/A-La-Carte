/**
 * Tests À La Carte's ingredient matching function.
 * Verifies that recipe ingredients match supported grocery price categories.
 */

import { describe, expect, it } from "vitest";

import { matchIngredient } from "../matchIngredient";

describe("matchIngredient", () => {
  it.each([
    ["chicken breast", "chicken breast"],
    ["eggs", "eggs"],
    ["pasta", "pasta"],
    ["white rice", "white rice"],
    ["all-purpose flour", "all-purpose flour"],
    ["whole milk", "whole milk"],
    ["butter", "butter"],
    ["tomatoes", "tomatoes"],
    ["olive oil", "olive oil"],
    ["onions", "onions"],
  ])("matches %s with %s", (name, expected) => {
    expect(matchIngredient(name)).toBe(expected);
  });

  it.each([
    ["all purpose flour", "all-purpose flour"],
    ["chicken breasts", "chicken breast"],
    ["egg", "eggs"],
    ["onion", "onions"],
    ["plain flour", "all-purpose flour"],
    ["tomato", "tomatoes"],
  ])("matches the ingredient alias %s with %s", (name, expected) => {
    expect(matchIngredient(name)).toBe(expected);
  });

  it.each([
    ["EGGS", "eggs"],
    ["Olive Oil", "olive oil"],
    ["  butter  ", "butter"],
    ["chicken   breast", "chicken breast"],
    ["  Whole   Milk  ", "whole milk"],
  ])("matches ingredients with different formatting: %s", (name, expected) => {
    expect(matchIngredient(name)).toBe(expected);
  });

  it.each([
    "",
    " ",
    "garlic",
    "salt",
    "tomato sauce",
    "almond milk",
    "peanut butter",
    "brown rice",
  ])("returns null for an unsupported ingredient: %s", (name) => {
    expect(matchIngredient(name)).toBeNull();
  });
});
