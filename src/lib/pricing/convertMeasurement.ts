/**
 * À La Carte's ingredient measurement conversion function.
 * Converts ingredient quantities into grams, milliliters, or items
 * to match the units used by grocery prices.
 */

import type { PriceUnit } from "./types";

type UnitConversion = {
  unit: PriceUnit;
  multiplier: number;
};

const UNIT_ALIASES = new Map<string, string>([
  ["cups", "cup"],
  ["fluid ounce", "fl oz"],
  ["fluid ounces", "fl oz"],
  ["gallon", "gal"],
  ["gallons", "gal"],
  ["gram", "g"],
  ["grams", "g"],
  ["kilogram", "kg"],
  ["kilograms", "kg"],
  ["lbs", "lb"],
  ["liter", "l"],
  ["liters", "l"],
  ["litre", "l"],
  ["litres", "l"],
  ["milligram", "mg"],
  ["milligrams", "mg"],
  ["milliliter", "ml"],
  ["milliliters", "ml"],
  ["millilitre", "ml"],
  ["millilitres", "ml"],
  ["ounce", "oz"],
  ["ounces", "oz"],
  ["pieces", "piece"],
  ["pint", "pt"],
  ["pints", "pt"],
  ["pound", "lb"],
  ["pounds", "lb"],
  ["quart", "qt"],
  ["quarts", "qt"],
  ["tablespoon", "tbsp"],
  ["tablespoons", "tbsp"],
  ["teaspoon", "tsp"],
  ["teaspoons", "tsp"],
  ["units", "unit"],
]);

const UNIT_CONVERSIONS = new Map<string, UnitConversion>([
  ["cup", { unit: "ml", multiplier: 236.5882365 }],
  ["dozen", { unit: "unit", multiplier: 12 }],
  ["each", { unit: "unit", multiplier: 1 }],
  ["fl oz", { unit: "ml", multiplier: 29.5735295625 }],
  ["g", { unit: "g", multiplier: 1 }],
  ["gal", { unit: "ml", multiplier: 3785.411784 }],
  ["kg", { unit: "g", multiplier: 1000 }],
  ["l", { unit: "ml", multiplier: 1000 }],
  ["lb", { unit: "g", multiplier: 453.59237 }],
  ["mg", { unit: "g", multiplier: 0.001 }],
  ["ml", { unit: "ml", multiplier: 1 }],
  ["oz", { unit: "g", multiplier: 28.349523125 }],
  ["piece", { unit: "unit", multiplier: 1 }],
  ["pt", { unit: "ml", multiplier: 473.176473 }],
  ["qt", { unit: "ml", multiplier: 946.352946 }],
  ["tbsp", { unit: "ml", multiplier: 14.78676478125 }],
  ["tsp", { unit: "ml", multiplier: 4.92892159375 }],
  ["unit", { unit: "unit", multiplier: 1 }],
]);

/**
 * Converts an ingredient quantity to the unit used by its grocery price.
 * Uses standard US measurements for volume conversions.
 *
 * @param quantity - The ingredient quantity.
 * @param unit - The ingredient's unit of measurement.
 * @param priceUnit - The unit used by the grocery price.
 * @returns The converted quantity, or null if it cannot be converted.
 */
export function convertQuantity(
  quantity: number,
  unit: string,
  priceUnit: PriceUnit,
): number | null {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return null;
  }

  const normalizedUnit = unit
    .trim()
    .toLowerCase()
    .replace(/\./g, "")
    .replace(/\s+/g, " ");

  const measurementUnit = UNIT_ALIASES.get(normalizedUnit) ?? normalizedUnit;

  const conversion = UNIT_CONVERSIONS.get(measurementUnit);

  if (!conversion || conversion.unit !== priceUnit) {
    return null;
  }

  const convertedQuantity = quantity * conversion.multiplier;

  return Number.isFinite(convertedQuantity) && convertedQuantity > 0
    ? convertedQuantity
    : null;
}
