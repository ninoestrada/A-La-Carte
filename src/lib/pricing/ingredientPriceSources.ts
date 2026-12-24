/**
 * À La Carte's ingredient price sources.
 * Lists the ingredients, where to find their prices, and their units of measurement.
 */

const GRAMS_PER_POUND = 453.59237;
const MILLILITERS_PER_GALLON = 3785.411784;

export const BLS_INGREDIENTS = [
  {
    name: "chicken breast",
    seriesId: "APU0000FF1101",
    quantity: GRAMS_PER_POUND,
    unit: "g",
  },
  {
    name: "eggs",
    seriesId: "APU0000708111",
    quantity: 12,
    unit: "unit",
  },
  {
    name: "pasta",
    seriesId: "APU0000701322",
    quantity: GRAMS_PER_POUND,
    unit: "g",
  },
  {
    name: "white rice",
    seriesId: "APU0000701312",
    quantity: GRAMS_PER_POUND,
    unit: "g",
  },
  {
    name: "all-purpose flour",
    seriesId: "APU0000701111",
    quantity: GRAMS_PER_POUND,
    unit: "g",
  },
  {
    name: "whole milk",
    seriesId: "APU0000709112",
    quantity: MILLILITERS_PER_GALLON,
    unit: "ml",
  },
  {
    name: "butter",
    seriesId: "APU0000FS1101",
    quantity: GRAMS_PER_POUND,
    unit: "g",
  },
  {
    name: "tomatoes",
    seriesId: "APU0000712311",
    quantity: GRAMS_PER_POUND,
    unit: "g",
  },
] as const;

export const OPEN_PRICES_INGREDIENTS = [
  {
    name: "olive oil",
    categoryTag: "en:olive-oils",
    priceType: "PRODUCT",
    unit: "ml",
  },
  {
    name: "onions",
    categoryTag: "en:onions",
    priceType: "CATEGORY",
    unit: "unit",
  },
] as const;
