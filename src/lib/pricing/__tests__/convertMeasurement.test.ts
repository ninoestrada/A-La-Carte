/**
 * Tests À La Carte's ingredient measurement conversion function.
 * Verifies that ingredient quantities are converted to the units
 * used by grocery prices.
 */

import { describe, expect, it } from "vitest";

import { convertQuantity } from "../convertMeasurement";

import type { PriceUnit } from "../types";

describe("convertQuantity", () => {
  describe("weight conversions", () => {
    it.each<[number, string, PriceUnit, number]>([
      [500, "g", "g", 500],
      [2, "kg", "g", 2000],
      [1, "lb", "g", 453.59237],
      [2, "oz", "g", 56.69904625],
      [500, "mg", "g", 0.5],
    ])("converts %s %s to %s", (quantity, unit, priceUnit, expected) => {
      expect(convertQuantity(quantity, unit, priceUnit)).toBeCloseTo(expected);
    });
  });

  describe("volume conversions", () => {
    it.each<[number, string, PriceUnit, number]>([
      [250, "ml", "ml", 250],
      [1, "l", "ml", 1000],
      [1, "cup", "ml", 236.5882365],
      [2, "tbsp", "ml", 29.5735295625],
      [1, "tsp", "ml", 4.92892159375],
      [1, "fl oz", "ml", 29.5735295625],
      [1, "gal", "ml", 3785.411784],
      [1, "pt", "ml", 473.176473],
      [1, "qt", "ml", 946.352946],
    ])("converts %s %s to %s", (quantity, unit, priceUnit, expected) => {
      expect(convertQuantity(quantity, unit, priceUnit)).toBeCloseTo(expected);
    });
  });

  describe("item conversions", () => {
    it.each<[number, string, number]>([
      [3, "unit", 3],
      [2, "pieces", 2],
      [4, "each", 4],
      [1, "dozen", 12],
    ])("converts %s %s to an item count", (quantity, unit, expected) => {
      expect(convertQuantity(quantity, unit, "unit")).toBe(expected);
    });
  });

  describe("measurement formatting", () => {
    it("supports measurement aliases", () => {
      expect(convertQuantity(2, "tablespoons", "ml")).toBeCloseTo(
        29.5735295625,
      );
    });

    it("handles capitalization, spaces, and periods", () => {
      expect(convertQuantity(2, "  TBSP.  ", "ml")).toBeCloseTo(29.5735295625);
    });
  });

  describe("invalid measurements", () => {
    it.each([0, -1, NaN, Infinity])(
      "returns null for an invalid quantity: %s",
      (quantity) => {
        expect(convertQuantity(quantity, "g", "g")).toBeNull();
      },
    );

    it("returns null for an unsupported unit", () => {
      expect(convertQuantity(1, "pinch", "g")).toBeNull();
    });

    it.each<[string, PriceUnit]>([
      ["cup", "g"],
      ["oz", "ml"],
      ["fl oz", "g"],
      ["unit", "g"],
    ])("does not convert %s to %s", (unit, priceUnit) => {
      expect(convertQuantity(1, unit, priceUnit)).toBeNull();
    });
  });
});
