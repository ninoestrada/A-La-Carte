/**
 * À La Carte's recipe view animation tests.
 * Checks view changes, layout transitions, reduced motion, and cleanup.
 */

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { useRef, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useRecipeViewAnimations } from "../useRecipeViewAnimations";

const animationMocks = vi.hoisted(() => ({
  to: vi.fn(),
  timeline: vi.fn(),
  fromTo: vi.fn(),
  set: vi.fn(),
  kill: vi.fn(),
}));

vi.mock("gsap", () => ({
  default: {
    to: animationMocks.to,
    timeline: animationMocks.timeline,
    set: animationMocks.set,
  },
}));

const MOTION_QUERY = "(prefers-reduced-motion: reduce)";

type View = "menu" | "gallery";

const recipeSections = [
  {
    id: "italian",
    title: "Italian",
    recipes: ["Homemade Pasta", "Margherita Pizza"],
  },
  {
    id: "mexican",
    title: "Mexican",
    recipes: ["Chicken Tacos", "Cheese Quesadillas"],
  },
];

/**
 * Finishes the animation that hides the current view.
 *
 * @param index - The animation to finish.
 */
function finishOutgoingAnimation(index = 0) {
  const [, settings] = animationMocks.to.mock.calls[index];

  act(() => {
    settings.onComplete();
  });
}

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
 * Displays recipe sections with menu and gallery controls for testing.
 *
 * @param props - The current search and recipe settings.
 * @returns The recipe view test component.
 */
function RecipeViewAnimationTest({
  isSearching = false,
  replaceRecipes = false,
}: {
  isSearching?: boolean;
  replaceRecipes?: boolean;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [sectionViews, setSectionViews] = useState<Record<string, View>>({});

  const animateViewChange = useRecipeViewAnimations(menuRef, isSearching);

  return (
    <div ref={menuRef}>
      {isSearching ? (
        <p>Search Results</p>
      ) : (
        recipeSections.map((section) => {
          const currentView = sectionViews[section.id] ?? "menu";

          const recipes = replaceRecipes
            ? ["New Recipe", "Another Recipe"]
            : section.recipes;

          return (
            <section
              key={section.id}
              aria-label={section.title}
              data-recipe-section={section.id}
            >
              <h2>{section.title}</h2>

              {(["menu", "gallery"] as const).map((view) => (
                <button
                  key={view}
                  aria-pressed={currentView === view}
                  onClick={() =>
                    animateViewChange(section.id, currentView, view, () =>
                      setSectionViews((previous) => ({
                        ...previous,
                        [section.id]: view,
                      })),
                    )
                  }
                >
                  {view === "menu" ? "Menu View" : "Gallery View"}
                </button>
              ))}

              <div key={currentView} data-recipe-view={currentView}>
                {currentView === "menu" ? (
                  <div data-recipe-list>
                    {recipes.map((recipe) => (
                      <button key={recipe} data-recipe-row>
                        {recipe}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p>Recipe Gallery</p>
                )}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}

beforeEach(() => {
  vi.clearAllMocks();

  animationMocks.to.mockReturnValue({
    kill: animationMocks.kill,
  });

  animationMocks.timeline.mockReturnValue({
    fromTo: animationMocks.fromTo,
    kill: animationMocks.kill,
  });

  mockMotionPreference();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("useRecipeViewAnimations", () => {
  describe("view changes", () => {
    it("fades out the current view before revealing the gallery", () => {
      render(<RecipeViewAnimationTest />);

      const section = within(screen.getByRole("region", { name: "Italian" }));

      fireEvent.click(section.getByRole("button", { name: "Gallery View" }));

      expect(animationMocks.to).toHaveBeenCalledTimes(1);
      expect(section.getByText("Homemade Pasta")).toBeTruthy();
      expect(section.queryByText("Recipe Gallery")).toBeNull();
      expect(animationMocks.timeline).not.toHaveBeenCalled();

      finishOutgoingAnimation();

      const gallery = section.getByText("Recipe Gallery").parentElement;

      expect(section.queryByText("Homemade Pasta")).toBeNull();
      expect(animationMocks.timeline).toHaveBeenCalledTimes(1);

      expect(animationMocks.fromTo).toHaveBeenCalledWith(
        [gallery],
        expect.objectContaining({ opacity: 0 }),
        expect.objectContaining({
          opacity: 1,
          clearProps: "opacity,transform",
        }),
        0,
      );
    });

    it("reveals individual recipe rows when returning to menu view", () => {
      render(<RecipeViewAnimationTest />);

      const section = within(screen.getByRole("region", { name: "Italian" }));

      fireEvent.click(section.getByRole("button", { name: "Gallery View" }));

      finishOutgoingAnimation();

      fireEvent.click(section.getByRole("button", { name: "Menu View" }));

      finishOutgoingAnimation(1);

      const recipeRows = [
        section.getByRole("button", { name: "Homemade Pasta" }),
        section.getByRole("button", { name: "Margherita Pizza" }),
      ];

      expect(animationMocks.fromTo).toHaveBeenLastCalledWith(
        recipeRows,
        expect.objectContaining({ opacity: 0 }),
        expect.objectContaining({
          opacity: 1,
          stagger: 0.04,
          clearProps: "opacity,transform",
        }),
        0,
      );
    });

    it("animates the layout height alongside the incoming view", () => {
      vi.spyOn(
        HTMLElement.prototype,
        "getBoundingClientRect",
      ).mockImplementation(function (this: HTMLElement) {
        const height = this.dataset.recipeView === "gallery" ? 320 : 240;

        return {
          x: 0,
          y: 0,
          width: 500,
          height,
          top: 0,
          right: 500,
          bottom: height,
          left: 0,
          toJSON: () => ({}),
        };
      });

      render(<RecipeViewAnimationTest />);

      const section = within(screen.getByRole("region", { name: "Italian" }));

      fireEvent.click(section.getByRole("button", { name: "Gallery View" }));

      finishOutgoingAnimation();

      const gallery = section.getByText("Recipe Gallery").parentElement;

      expect(animationMocks.fromTo).toHaveBeenCalledWith(
        gallery,
        { height: 240 },
        expect.objectContaining({
          height: 320,
          clearProps: "height",
        }),
        0,
      );

      expect(animationMocks.fromTo).toHaveBeenCalledWith(
        [gallery],
        expect.objectContaining({ opacity: 0 }),
        expect.objectContaining({ opacity: 1 }),
        0,
      );
    });

    it("animates view changes independently in each section", () => {
      render(<RecipeViewAnimationTest />);

      const italian = within(screen.getByRole("region", { name: "Italian" }));

      const mexican = within(screen.getByRole("region", { name: "Mexican" }));

      fireEvent.click(italian.getByRole("button", { name: "Gallery View" }));

      fireEvent.click(mexican.getByRole("button", { name: "Gallery View" }));

      expect(animationMocks.to).toHaveBeenCalledTimes(2);

      finishOutgoingAnimation();

      expect(italian.getByText("Recipe Gallery")).toBeTruthy();
      expect(mexican.getByText("Chicken Tacos")).toBeTruthy();

      finishOutgoingAnimation(1);

      expect(mexican.getByText("Recipe Gallery")).toBeTruthy();
      expect(animationMocks.timeline).toHaveBeenCalledTimes(2);
    });

    it("ignores repeated clicks and cancels an unwanted view change", () => {
      render(<RecipeViewAnimationTest />);

      const section = within(screen.getByRole("region", { name: "Italian" }));

      const galleryButton = section.getByRole("button", {
        name: "Gallery View",
      });

      fireEvent.click(galleryButton);
      fireEvent.click(galleryButton);

      expect(animationMocks.to).toHaveBeenCalledTimes(1);

      fireEvent.click(section.getByRole("button", { name: "Menu View" }));

      expect(animationMocks.kill).toHaveBeenCalledTimes(1);

      finishOutgoingAnimation();

      expect(section.getByText("Homemade Pasta")).toBeTruthy();
      expect(section.queryByText("Recipe Gallery")).toBeNull();
      expect(animationMocks.timeline).not.toHaveBeenCalled();
    });

    it("stops the menu entrance when its recipe rows are replaced", () => {
      const { rerender } = render(<RecipeViewAnimationTest />);

      const section = within(screen.getByRole("region", { name: "Italian" }));

      fireEvent.click(section.getByRole("button", { name: "Gallery View" }));

      finishOutgoingAnimation();

      fireEvent.click(section.getByRole("button", { name: "Menu View" }));

      finishOutgoingAnimation(1);

      const previousRows = [
        section.getByRole("button", { name: "Homemade Pasta" }),
        section.getByRole("button", { name: "Margherita Pizza" }),
      ];

      animationMocks.kill.mockClear();
      animationMocks.set.mockClear();

      rerender(<RecipeViewAnimationTest replaceRecipes />);

      expect(animationMocks.kill).toHaveBeenCalledTimes(1);

      expect(animationMocks.set).toHaveBeenCalledWith(previousRows, {
        clearProps: "opacity,transform",
      });

      expect(section.getByText("New Recipe")).toBeTruthy();
      expect(section.queryByText("Homemade Pasta")).toBeNull();
    });
  });

  describe("reduced motion", () => {
    it("changes views without animations when reduced motion is enabled", () => {
      mockMotionPreference(true);

      render(<RecipeViewAnimationTest />);

      const section = within(screen.getByRole("region", { name: "Italian" }));

      fireEvent.click(section.getByRole("button", { name: "Gallery View" }));

      expect(section.getByText("Recipe Gallery")).toBeTruthy();
      expect(animationMocks.to).not.toHaveBeenCalled();
      expect(animationMocks.timeline).not.toHaveBeenCalled();
    });

    it("completes the view change when reduced motion is enabled during an animation", () => {
      const motionPreference = mockMotionPreference();

      render(<RecipeViewAnimationTest />);

      const section = within(screen.getByRole("region", { name: "Italian" }));

      fireEvent.click(section.getByRole("button", { name: "Gallery View" }));

      act(() => {
        Object.defineProperty(motionPreference, "matches", {
          value: true,
          configurable: true,
        });

        motionPreference.dispatchEvent(
          Object.assign(new Event("change"), {
            matches: true,
          }),
        );
      });

      expect(animationMocks.kill).toHaveBeenCalledTimes(1);
      expect(section.getByText("Recipe Gallery")).toBeTruthy();
      expect(animationMocks.timeline).not.toHaveBeenCalled();
    });
  });

  describe("animation cleanup", () => {
    it("cancels pending view changes when searching", () => {
      const { rerender } = render(<RecipeViewAnimationTest />);

      const section = within(screen.getByRole("region", { name: "Italian" }));

      fireEvent.click(section.getByRole("button", { name: "Gallery View" }));

      rerender(<RecipeViewAnimationTest isSearching />);

      expect(animationMocks.kill).toHaveBeenCalledTimes(1);
      expect(screen.getByText("Search Results")).toBeTruthy();

      finishOutgoingAnimation();

      rerender(<RecipeViewAnimationTest />);

      expect(screen.getByText("Homemade Pasta")).toBeTruthy();
      expect(screen.queryByText("Recipe Gallery")).toBeNull();
      expect(animationMocks.timeline).not.toHaveBeenCalled();
    });

    it("removes active animations and event listeners when unmounted", () => {
      const motionPreference = mockMotionPreference();

      const { unmount } = render(<RecipeViewAnimationTest />);

      const section = within(screen.getByRole("region", { name: "Italian" }));

      fireEvent.click(section.getByRole("button", { name: "Gallery View" }));

      finishOutgoingAnimation();

      const gallery = section.getByText("Recipe Gallery").parentElement;

      animationMocks.kill.mockClear();
      animationMocks.set.mockClear();

      unmount();

      expect(animationMocks.kill).toHaveBeenCalledTimes(1);

      expect(animationMocks.set).toHaveBeenCalledWith(gallery, {
        clearProps: "height,opacity,transform",
      });

      expect(motionPreference.removeEventListener).toHaveBeenCalledWith(
        "change",
        expect.any(Function),
      );
    });
  });
});
