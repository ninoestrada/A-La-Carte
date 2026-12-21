/**
 * À La Carte's recipe display tags.
 * Combines recipe categories and dietary tags without repeating them.
 */

/**
 * Gets the category and dietary tags to display for a recipe.
 *
 * @param category - The recipe category.
 * @param dietaryTags - The recipe's dietary tags.
 * @returns The tags to display.
 */
export function getRecipeDisplayTags(
  category: string | null | undefined,
  dietaryTags: string[] | null,
): string[] {
  const tags = [category, ...(dietaryTags ?? [])];
  const displayTags = new Map<string, string>();

  for (const tag of tags) {
    const name = tag?.trim();

    if (name && !displayTags.has(name.toLowerCase())) {
      displayTags.set(name.toLowerCase(), name);
    }
  }

  return [...displayTags.values()];
}
