/**
 * À La Carte's recipe instruction formatting tests.
 * Checks that external recipe instructions are separated correctly.
 */

import { describe, expect, it } from "vitest";

import { formatRecipeInstructions } from "../formatRecipeInstructions";

describe("formatRecipeInstructions", () => {
  it("returns no steps when instructions are missing or empty", () => {
    expect(formatRecipeInstructions(null)).toEqual([]);
    expect(formatRecipeInstructions("")).toEqual([]);
    expect(formatRecipeInstructions("   ")).toEqual([]);
  });

  it("preserves instructions separated by line breaks", () => {
    const instructions =
      "Boil the pasta.\r\n\r\nPrepare the sauce.\r\nCombine and serve.";

    expect(formatRecipeInstructions(instructions)).toEqual([
      "Boil the pasta.",
      "Prepare the sauce.",
      "Combine and serve.",
    ]);
  });

  it("separates numbered steps and removes existing numbers", () => {
    const instructions =
      "1. Boil the pasta. 2. Prepare the sauce. 3. Combine and serve.";

    expect(formatRecipeInstructions(instructions)).toEqual([
      "Boil the pasta.",
      "Prepare the sauce.",
      "Combine and serve.",
    ]);
  });

  it("removes step labels on separate lines and keeps their instructions together", () => {
    const instructions =
      "step 1\r\nHeat the oil. Add the onions.\r\n\r\nstep 2\r\nAdd the peppers.\r\n\r\nstep 3\r\nMix in the herbs. Stir in the tomatoes.\r\n\r\nstep 4\r\nCrack the eggs over the vegetables.";

    expect(formatRecipeInstructions(instructions)).toEqual([
      "Heat the oil. Add the onions.",
      "Add the peppers.",
      "Mix in the herbs. Stir in the tomatoes.",
      "Crack the eggs over the vegetables.",
    ]);
  });

  it("separates instructions written as one paragraph", () => {
    const instructions =
      "Slice the potatoes. Boil until firm. Drain and serve.";

    expect(formatRecipeInstructions(instructions)).toEqual([
      "Slice the potatoes.",
      "Boil until firm.",
      "Drain and serve.",
    ]);
  });

  it("keeps comments in parentheses attached to the previous step", () => {
    const instructions =
      "Add creme fraiche. (Full fat tastes better!) Stir until combined.";

    expect(formatRecipeInstructions(instructions)).toEqual([
      "Add creme fraiche. (Full fat tastes better!)",
      "Stir until combined.",
    ]);
  });

  it("preserves measurements, serving sizes, and cooking times", () => {
    const instructions =
      "To serve 4: use 800g of potatoes. Add 1.5 cups of water. Cook for 5-8 minutes.";

    expect(formatRecipeInstructions(instructions)).toEqual([
      "To serve 4: use 800g of potatoes.",
      "Add 1.5 cups of water.",
      "Cook for 5-8 minutes.",
    ]);
  });

  it("preserves serving sizes and measurements within numbered steps", () => {
    const instructions =
      "1. To serve 4: use 800g of potatoes. 2. Add 1.5 cups of water. 3. Cook for 5-8 minutes.";

    expect(formatRecipeInstructions(instructions)).toEqual([
      "To serve 4: use 800g of potatoes.",
      "Add 1.5 cups of water.",
      "Cook for 5-8 minutes.",
    ]);
  });

  it("keeps standalone headings with the instructions that follow them", () => {
    const instructions =
      "Grill the meat.\r\n\r\nPro Tips:\r\nUse a mix of wood and charcoal.\r\nSeason the meat just before grilling.\r\n\r\nServing Suggestions:\r\nServe with chimichurri sauce.";

    expect(formatRecipeInstructions(instructions)).toEqual([
      "Grill the meat.",
      "Pro Tips: Use a mix of wood and charcoal.",
      "Season the meat just before grilling.",
      "Serving Suggestions: Serve with chimichurri sauce.",
    ]);
  });
});
