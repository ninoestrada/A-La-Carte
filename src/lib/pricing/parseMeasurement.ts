/**
 * À La Carte's ingredient measurement parsing functions.
 * Converts ingredient quantities into numbers and separates
 * quantities from their units of measurement.
 */

type IngredientMeasurement = {
  quantity: number;
  unit: string;
};

const UNICODE_FRACTIONS = new Map<string, string>([
  ["¼", "1/4"],
  ["½", "1/2"],
  ["¾", "3/4"],
  ["⅓", "1/3"],
  ["⅔", "2/3"],
  ["⅛", "1/8"],
  ["⅜", "3/8"],
  ["⅝", "5/8"],
  ["⅞", "7/8"],
]);

/**
 * Converts an ingredient quantity into a number.
 * Supports whole numbers, decimals, and fractions.
 *
 * @param quantity - The ingredient quantity.
 * @returns The quantity as a number, or null if it cannot be determined.
 */
export function parseQuantity(quantity: string | null): number | null {
  if (!quantity) {
    return null;
  }

  let normalizedQuantity = quantity.trim();

  for (const [fraction, replacement] of UNICODE_FRACTIONS) {
    normalizedQuantity = normalizedQuantity.replaceAll(
      fraction,
      ` ${replacement}`,
    );
  }

  normalizedQuantity = normalizedQuantity.trim().replace(/\s+/g, " ");

  let amount: number;

  if (/^\d+(\.\d+)?$|^\.\d+$/.test(normalizedQuantity)) {
    amount = Number(normalizedQuantity);
  } else if (/^\d+\/\d+$/.test(normalizedQuantity)) {
    const [numerator, denominator] = normalizedQuantity.split("/").map(Number);

    amount = numerator / denominator;
  } else if (/^\d+ \d+\/\d+$/.test(normalizedQuantity)) {
    const [wholeNumber, fraction] = normalizedQuantity.split(" ");
    const [numerator, denominator] = fraction.split("/").map(Number);

    amount = Number(wholeNumber) + numerator / denominator;
  } else {
    return null;
  }

  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

/**
 * Separates an ingredient measurement into its quantity and unit.
 * Supports measurements stored together or separately.
 *
 * @param quantity - The ingredient quantity or combined measurement.
 * @param unit - The ingredient's unit of measurement, if provided separately.
 * @returns The quantity and unit, or null if they cannot be determined.
 */
export function parseMeasurement(
  quantity: string | null,
  unit: string | null,
): IngredientMeasurement | null {
  if (!quantity?.trim()) {
    return null;
  }

  if (unit?.trim()) {
    const amount = parseQuantity(quantity);

    return amount === null ? null : { quantity: amount, unit: unit.trim() };
  }

  const amount = parseQuantity(quantity);

  if (amount !== null) {
    return { quantity: amount, unit: "unit" };
  }

  const measurement = quantity.trim().match(/^(.+?)\s*([a-zA-Z][a-zA-Z.\s]*)$/);

  if (!measurement) {
    return null;
  }

  const [, measurementQuantity, measurementUnit] = measurement;
  const parsedQuantity = parseQuantity(measurementQuantity);

  if (parsedQuantity === null) {
    return null;
  }

  return {
    quantity: parsedQuantity,
    unit: measurementUnit.trim(),
  };
}
