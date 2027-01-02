/**
 * Tests À La Carte's recipe carousel.
 * Checks card reveals, search results, reduced motion, and animation cleanup.
 */

import { act, cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { LocalRecipeSummary } from "@/lib/recipes/types";

import RecipeCarousel from "../RecipeCarousel";

const carouselMocks = vi.hoisted(() => {
  const listeners = new Map<string, () => void>();

  return {
    listeners,
    slidesInView: vi.fn<() => number[]>(),
    on: vi.fn((event: string, callback: () => void) => {
      listeners.set(event, callback);
    }),
    off: vi.fn((event: string, callback: () => void) => {
      if (listeners.get(event) === callback) {
        listeners.delete(event);
      }
    }),
  };
});

vi.mock("@mantine/carousel", () => ({
  Carousel: Object.assign(
    function MockCarousel({
      children,
      getEmblaApi,
    }: {
      children: ReactNode;
      getEmblaApi: (api: typeof carouselMocks) => void;
    }) {
      useEffect(() => {
        getEmblaApi(carouselMocks);
      }, [getEmblaApi]);

      return <div>{children}</div>;
    },
    {
      Slide: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    },
  ),
}));

vi.mock("@mantine/core", () => ({
  Title: ({ children }: { children: ReactNode }) => <h2>{children}</h2>,
}));

vi.mock("../FullRecipeModal", () => ({
  default: () => null,
}));

vi.mock("../RecipeCard", () => ({
  default: ({
    title,
    shouldReveal,
  }: {
    title: string;
    shouldReveal: boolean;
  }) => <div data-testid={title}>{shouldReveal ? "Revealed" : "Waiting"}</div>,
}));

vi.mock("../RecipeModal", () => ({
  default: () => null,
}));

const MOTION_QUERY = "(prefers-reduced-motion: reduce)";

const recipes: LocalRecipeSummary[] = [
  {
    id: "recipe-1",
    source: "local",
    title: "Homemade Pasta",
    image_url: "https://example.com/pasta.jpg",
    cuisine: "Italian",
    category: "Vegetarian",
    cook_time_minutes: 30,
    servings: 4,
    dietary_tags: null,
    estimated_cost: null,
    recipe_ingredients: [],
  },
  {
    id: "recipe-2",
    source: "local",
    title: "Margherita Pizza",
    image_url: "https://example.com/pizza.jpg",
    cuisine: "Italian",
    category: "Vegetarian",
    cook_time_minutes: 25,
    servings: 2,
    dietary_tags: null,
    estimated_cost: null,
    recipe_ingredients: [],
  },
  {
    id: "recipe-3",
    source: "local",
    title: "Mushroom Risotto",
    image_url: "https://example.com/risotto.jpg",
    cuisine: "Italian",
    category: "Vegetarian",
    cook_time_minutes: 40,
    servings: 4,
    dietary_tags: null,
    estimated_cost: null,
    recipe_ingredients: [],
  },
];

/**
 * Sets the user's reduced-motion preference.
 *
 * @param prefersReducedMotion - Whether reduced motion is enabled.
 * @returns The mocked media query.
 */
function mockMotionPreference(prefersReducedMotion = false) {
  const motionPreference = Object.assign(new EventTarget(), {
    matches: prefersReducedMotion,
    media: MOTION_QUERY,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }) as MediaQueryList;

  vi.spyOn(motionPreference, "addEventListener");
  vi.spyOn(motionPreference, "removeEventListener");

  vi.spyOn(window, "matchMedia").mockReturnValue(motionPreference);

  return motionPreference;
}

/**
 * Changes the visible carousel slides.
 *
 * @param slideIndexes - The indexes of the visible slides.
 */
function showSlides(slideIndexes: number[]) {
  carouselMocks.slidesInView.mockReturnValue(slideIndexes);

  act(() => {
    carouselMocks.listeners.get("slidesInView")?.();
  });
}

/**
 * Advances the timers for scheduled card reveals.
 *
 * @param milliseconds - The amount of time to advance.
 */
function advanceRevealTimers(milliseconds: number) {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
}

/**
 * Creates the recipe carousel for testing.
 *
 * @param isSectionReady - Whether the section is ready to reveal cards.
 * @returns The recipe carousel.
 */
function renderRecipeCarousel(isSectionReady = true) {
  return (
    <RecipeCarousel
      title="Italian"
      recipes={recipes}
      isSectionReady={isSectionReady}
    />
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();

  carouselMocks.listeners.clear();
  carouselMocks.slidesInView.mockReturnValue([0, 1]);

  mockMotionPreference();
});

afterEach(() => {
  cleanup();

  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("RecipeCarousel", () => {
  describe("card reveals", () => {
    it("waits until the section is ready before revealing cards", () => {
      const { rerender } = render(renderRecipeCarousel(false));

      advanceRevealTimers(1000);

      expect(screen.getByTestId("Homemade Pasta")).toHaveTextContent("Waiting");

      expect(screen.getByTestId("Margherita Pizza")).toHaveTextContent(
        "Waiting",
      );

      rerender(renderRecipeCarousel());

      advanceRevealTimers(1000);

      expect(screen.getByTestId("Homemade Pasta")).toHaveTextContent(
        "Revealed",
      );

      expect(screen.getByTestId("Margherita Pizza")).toHaveTextContent(
        "Revealed",
      );
    });

    it("reveals visible cards in order with staggered timing", () => {
      carouselMocks.slidesInView.mockReturnValue([1, 0]);

      render(renderRecipeCarousel());

      advanceRevealTimers(0);

      expect(screen.getByTestId("Homemade Pasta")).toHaveTextContent(
        "Revealed",
      );

      expect(screen.getByTestId("Margherita Pizza")).toHaveTextContent(
        "Waiting",
      );

      advanceRevealTimers(150);

      expect(screen.getByTestId("Margherita Pizza")).toHaveTextContent(
        "Revealed",
      );

      expect(screen.getByTestId("Mushroom Risotto")).toHaveTextContent(
        "Waiting",
      );
    });

    it("reveals newly visible cards without replaying previous cards", () => {
      render(renderRecipeCarousel());

      advanceRevealTimers(150);

      showSlides([1, 2]);

      advanceRevealTimers(0);

      expect(screen.getByTestId("Mushroom Risotto")).toHaveTextContent(
        "Revealed",
      );

      showSlides([0, 1]);

      expect(screen.getByTestId("Homemade Pasta")).toHaveTextContent(
        "Revealed",
      );

      expect(screen.getByTestId("Margherita Pizza")).toHaveTextContent(
        "Revealed",
      );

      expect(vi.getTimerCount()).toBe(0);
    });
  });

  describe("search result reveals", () => {
    it("staggers new results after typing stops and cancels pending reveals when typing resumes", () => {
      const { rerender } = render(
        <RecipeCarousel
          title="Search Results"
          recipes={recipes.slice(0, 1)}
          staggerReveals={false}
        />,
      );

      expect(screen.getByTestId("Homemade Pasta")).toHaveTextContent(
        "Revealed",
      );

      carouselMocks.slidesInView.mockReturnValue([0, 1, 2]);

      rerender(
        <RecipeCarousel
          title="Search Results"
          recipes={recipes}
          staggerReveals
        />,
      );

      advanceRevealTimers(0);

      expect(screen.getByTestId("Homemade Pasta")).toHaveTextContent(
        "Revealed",
      );

      expect(screen.getByTestId("Margherita Pizza")).toHaveTextContent(
        "Revealed",
      );

      expect(screen.getByTestId("Mushroom Risotto")).toHaveTextContent(
        "Waiting",
      );

      advanceRevealTimers(40);

      rerender(
        <RecipeCarousel
          title="Search Results"
          recipes={recipes}
          staggerReveals={false}
        />,
      );

      expect(screen.getByTestId("Mushroom Risotto")).toHaveTextContent(
        "Revealed",
      );

      expect(vi.getTimerCount()).toBe(0);
    });
  });

  describe("reduced motion", () => {
    it("reveals visible cards immediately when reduced motion is enabled", () => {
      mockMotionPreference(true);

      render(renderRecipeCarousel());

      expect(screen.getByTestId("Homemade Pasta")).toHaveTextContent(
        "Revealed",
      );

      expect(screen.getByTestId("Margherita Pizza")).toHaveTextContent(
        "Revealed",
      );

      expect(screen.getByTestId("Mushroom Risotto")).toHaveTextContent(
        "Waiting",
      );

      expect(vi.getTimerCount()).toBe(0);
    });

    it("finishes pending reveals when reduced motion is enabled", () => {
      const motionPreference = mockMotionPreference();

      render(renderRecipeCarousel());

      advanceRevealTimers(0);

      expect(screen.getByTestId("Margherita Pizza")).toHaveTextContent(
        "Waiting",
      );

      act(() => {
        Object.defineProperty(motionPreference, "matches", {
          configurable: true,
          value: true,
        });

        motionPreference.dispatchEvent(new Event("change"));
      });

      expect(screen.getByTestId("Margherita Pizza")).toHaveTextContent(
        "Revealed",
      );

      expect(vi.getTimerCount()).toBe(0);
    });
  });

  describe("animation cleanup", () => {
    it("removes event listeners and cancels pending reveals when unmounted", () => {
      const motionPreference = mockMotionPreference();

      const { unmount } = render(renderRecipeCarousel());

      expect(vi.getTimerCount()).toBeGreaterThan(0);

      unmount();

      expect(carouselMocks.off).toHaveBeenCalledWith(
        "slidesInView",
        expect.any(Function),
      );

      expect(carouselMocks.off).toHaveBeenCalledWith(
        "reInit",
        expect.any(Function),
      );

      expect(motionPreference.removeEventListener).toHaveBeenCalledWith(
        "change",
        expect.any(Function),
      );

      expect(carouselMocks.listeners.size).toBe(0);
      expect(vi.getTimerCount()).toBe(0);
    });
  });
});
