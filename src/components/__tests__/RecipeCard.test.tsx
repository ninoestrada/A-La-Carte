/**
 * Tests À La Carte's recipe card.
 * Checks image loading, reveals, and fallback behavior.
 */

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import RecipeCard from "../RecipeCard";
import classes from "../RecipeCard.module.css";

vi.mock("@/lib/fonts", () => ({
  cormorant: { className: "cormorant" },
}));

const IMAGE_URL = "https://example.com/pasta.jpg";
const UPDATED_IMAGE_URL = "https://example.com/pizza.jpg";
const RECIPE_TITLE = "Homemade Pasta";

const decodeImage = vi.fn<() => Promise<void>>();
const openRecipe = vi.fn();

/**
 * Creates a promise that allows image decoding to finish manually.
 *
 * @returns The promise and its resolve function.
 */
function createPendingDecode() {
  let resolve!: () => void;

  const promise = new Promise<void>((resolvePromise) => {
    resolve = resolvePromise;
  });

  return { promise, resolve };
}

/**
 * Returns the recipe image displayed in the card.
 *
 * @returns The recipe image element.
 */
function getRecipeImage() {
  const card = screen.getByRole("button", {
    name: `View recipe: ${RECIPE_TITLE}`,
  });

  const image = card.querySelector("img");

  if (!image) {
    throw new Error("Recipe image was not found.");
  }

  return image;
}

/**
 * Returns the recipe card's fallback elements.
 *
 * @returns The fallback background and title overlay.
 */
function getRecipeFallback() {
  const card = screen.getByRole("button", {
    name: `View recipe: ${RECIPE_TITLE}`,
  });

  return {
    background: card.querySelector(`.${classes.cardFallback}`),
    overlay: card.querySelector("[data-recipe-card-overlay]"),
  };
}

/**
 * Creates a recipe card for testing.
 *
 * @param image - The recipe image URL.
 * @param shouldReveal - Whether the card is ready to reveal.
 * @returns The recipe card.
 */
function renderRecipeCard(image = IMAGE_URL, shouldReveal = true) {
  return (
    <RecipeCard
      id="recipe-1"
      image={image}
      title={RECIPE_TITLE}
      onOpen={openRecipe}
      shouldReveal={shouldReveal}
    />
  );
}

beforeEach(() => {
  vi.clearAllMocks();

  decodeImage.mockResolvedValue(undefined);

  vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(
    false,
  );

  vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(
    0,
  );

  vi.stubGlobal("unusedRecipeCardTestPlaceholder", undefined);

  Object.defineProperty(HTMLImageElement.prototype, "decode", {
    configurable: true,
    writable: true,
    value: decodeImage,
  });
});

afterEach(() => {
  cleanup();

  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
});

describe("RecipeCard", () => {
  describe("image reveals", () => {
    it("waits for image decoding and reveal permission before displaying the image", async () => {
      const pendingDecode = createPendingDecode();

      decodeImage.mockReturnValueOnce(pendingDecode.promise);

      const { rerender } = render(renderRecipeCard(IMAGE_URL, false));

      const image = getRecipeImage();

      expect(image).not.toHaveClass(classes.imageLoaded);

      fireEvent.load(image);

      expect(decodeImage).toHaveBeenCalledTimes(1);
      expect(image).not.toHaveClass(classes.imageLoaded);

      await act(async () => {
        pendingDecode.resolve();
      });

      expect(image).not.toHaveClass(classes.imageLoaded);

      rerender(renderRecipeCard());

      expect(image).toHaveClass(classes.imageLoaded);
    });

    it("reveals images that are already cached", async () => {
      vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(
        true,
      );

      vi.spyOn(
        HTMLImageElement.prototype,
        "naturalWidth",
        "get",
      ).mockReturnValue(800);

      render(renderRecipeCard());

      await act(async () => {
        await Promise.resolve();
      });

      expect(decodeImage).toHaveBeenCalledTimes(1);

      expect(getRecipeImage()).toHaveClass(classes.imageLoaded);
    });

    it("ignores outdated image loading results when the image changes", async () => {
      const pendingDecode = createPendingDecode();

      decodeImage.mockReturnValueOnce(pendingDecode.promise);

      const { rerender } = render(renderRecipeCard());

      fireEvent.load(getRecipeImage());

      rerender(renderRecipeCard(UPDATED_IMAGE_URL));

      const updatedImage = getRecipeImage();

      expect(updatedImage).toHaveAttribute("src", UPDATED_IMAGE_URL);

      await act(async () => {
        fireEvent.load(updatedImage);
      });

      expect(updatedImage).toHaveClass(classes.imageLoaded);

      await act(async () => {
        pendingDecode.resolve();
      });

      expect(updatedImage).toHaveClass(classes.imageLoaded);
    });
  });

  describe("image fallback", () => {
    it("reveals the fallback when a recipe has no image", () => {
      const { container, rerender } = render(renderRecipeCard("", false));

      expect(container.querySelector("img")).not.toBeInTheDocument();

      const { background, overlay } = getRecipeFallback();

      expect(background).toBeInTheDocument();
      expect(background).not.toHaveClass(classes.cardFallbackRevealed);

      expect(overlay).not.toHaveClass(classes.fallbackTitleRevealed);

      rerender(renderRecipeCard(""));

      expect(background).toHaveClass(classes.cardFallbackRevealed);

      expect(overlay).toHaveClass(classes.fallbackTitleRevealed);
    });

    it("displays the fallback when an image fails to load", () => {
      const { container } = render(renderRecipeCard());

      fireEvent.error(getRecipeImage());

      expect(container.querySelector("img")).not.toBeInTheDocument();

      const { background, overlay } = getRecipeFallback();

      expect(background).toHaveClass(classes.cardFallbackRevealed);

      expect(overlay).toHaveClass(classes.fallbackTitleRevealed);
    });

    it("displays the fallback when image decoding fails", async () => {
      decodeImage.mockRejectedValueOnce(new Error("Image decoding failed."));

      const { container } = render(renderRecipeCard());

      await act(async () => {
        fireEvent.load(getRecipeImage());
      });

      expect(container.querySelector("img")).not.toBeInTheDocument();

      const { background, overlay } = getRecipeFallback();

      expect(background).toHaveClass(classes.cardFallbackRevealed);

      expect(overlay).toHaveClass(classes.fallbackTitleRevealed);
    });
  });
});
