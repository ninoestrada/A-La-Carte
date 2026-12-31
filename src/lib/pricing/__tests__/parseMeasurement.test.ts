/**
 * Tests À La Carte's ingredient measurement parsing functions.
 * Verifies that ingredient quantities and units are read correctly.
 */

import { describe, expect, it } from "vitest";

import { parseMeasurement, parseQuantity } from "../parseMeasurement";

describe("parseQuantity", () => {
  it.each([
    ["2", 2],
    ["500", 500],
    ["0.5", 0.5],
    [".5", 0.5],
    ["1/2", 0.5],
    ["3/4", 0.75],
    ["1 1/2", 1.5],
    ["2 3/4", 2.75],
    ["¼", 0.25],
    ["½", 0.5],
    ["¾", 0.75],
    ["1½", 1.5],
    ["2 ½", 2.5],
    ["⅓", 1 / 3],
    ["⅔", 2 / 3],
    ["⅛", 0.125],
    ["⅜", 0.375],
    ["⅝", 0.625],
    ["⅞", 0.875],
    ["  2  ", 2],
    ["1   1/2", 1.5],
  ])("converts %s to %s", (quantity, expected) => {
    expect(parseQuantity(quantity)).toBeCloseTo(expected);
  });

  it.each([
    null,
    "",
    " ",
    "0",
    "-1",
    "1/0",
    "1 1/0",
    "0/2",
    "1-2",
    "1 to 2",
    "to taste",
    "as needed",
    "2 cups",
    "Infinity",
    "NaN",
  ])("returns null for an invalid quantity: %s", (quantity) => {
    expect(parseQuantity(quantity)).toBeNull();
  });
});

describe("parseMeasurement", () => {
  it.each([
    ["2", "tablespoons", 2, "tablespoons"],
    ["1/2", "cup", 0.5, "cup"],
    ["1 1/2", "cups", 1.5, "cups"],
    ["500", "g", 500, "g"],
    ["2", "  tbsp  ", 2, "tbsp"],
  ])(
    "reads a quantity and unit stored separately: %s %s",
    (quantity, unit, expectedQuantity, expectedUnit) => {
      expect(parseMeasurement(quantity, unit)).toEqual({
        quantity: expectedQuantity,
        unit: expectedUnit,
      });
    },
  );

  it.each([
    ["2 tablespoons", 2, "tablespoons"],
    ["1/2 cup", 0.5, "cup"],
    ["1 1/2 cups", 1.5, "cups"],
    ["½ cup", 0.5, "cup"],
    ["500g", 500, "g"],
    ["250ml", 250, "ml"],
    ["2 fl oz", 2, "fl oz"],
    ["3", 3, "unit"],
    ["1 dozen", 1, "dozen"],
  ])(
    "reads a combined measurement: %s",
    (measurement, expectedQuantity, expectedUnit) => {
      expect(parseMeasurement(measurement, null)).toEqual({
        quantity: expectedQuantity,
        unit: expectedUnit,
      });
    },
  );

  it.each([
    null,
    "",
    " ",
    "to taste",
    "as needed",
    "1-2 cups",
    "0 grams",
    "-2 cups",
    "1/0 cup",
  ])("returns null for an invalid measurement: %s", (measurement) => {
    expect(parseMeasurement(measurement, null)).toBeNull();
  });

  it("treats a quantity without a unit as an item count", () => {
    expect(parseMeasurement("3", "")).toEqual({
      quantity: 3,
      unit: "unit",
    });
  });

  it("returns null when a separate quantity is invalid", () => {
    expect(parseMeasurement("to taste", "grams")).toBeNull();
  });
});
