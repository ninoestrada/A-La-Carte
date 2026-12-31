/**
 * À La Carte's shared recipe form validation.
 * Defines the limits and helpers used when validating recipe information.
 */

export const MAX_INGREDIENT_NAME_LENGTH = 60;
export const MAX_INGREDIENT_QUANTITY_LENGTH = 30;
export const MAX_INGREDIENT_UNIT_LENGTH = 30;
export const MAX_INSTRUCTION_LENGTH = 1000;
export const MAX_PHOTO_SIZE = 5 * 1024 * 1024;
export const MAX_SERVINGS = 2147483647;
export const MAX_TITLE_LENGTH = 100;

/**
 * Counts the characters in a string after removing surrounding whitespace.
 *
 * @param value - The text to count.
 * @returns The number of characters.
 */
export function countCharacters(value: string): number {
  return [...value.trim()].length;
}
