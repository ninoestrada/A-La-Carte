/**
 * À La Carte's recipe draft return helpers.
 * Remember where users should return after signing in.
 */

export type RecipeDraftDestination = "modal" | "page";

export const RECIPE_DRAFT_RESUME_KEY = "a-la-carte:resume-recipe-draft";

/**
 * Remembers where the user should return after signing in.
 *
 * @param destination - The recipe creation modal or page.
 */
export function rememberRecipeDraftResume(
  destination: RecipeDraftDestination,
): void {
  window.sessionStorage.setItem(RECIPE_DRAFT_RESUME_KEY, destination);
}

/**
 * Retrieves and removes the saved recipe creation destination.
 *
 * @returns The destination, or null if no valid destination is saved.
 */
export function consumeRecipeDraftResume(): RecipeDraftDestination | null {
  try {
    const destination = window.sessionStorage.getItem(RECIPE_DRAFT_RESUME_KEY);

    window.sessionStorage.removeItem(RECIPE_DRAFT_RESUME_KEY);

    return destination === "modal" || destination === "page"
      ? destination
      : null;
  } catch (error) {
    console.error("Unable to restore recipe creation:", error);

    return null;
  }
}

/**
 * Removes the saved recipe creation destination.
 */
export function clearRecipeDraftResume(): void {
  try {
    window.sessionStorage.removeItem(RECIPE_DRAFT_RESUME_KEY);
  } catch (error) {
    console.error("Unable to clear recipe creation destination:", error);
  }
}
