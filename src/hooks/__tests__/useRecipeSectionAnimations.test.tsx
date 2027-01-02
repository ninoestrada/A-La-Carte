/**
 * Tests À La Carte's recipe section animations.
 * Checks scroll reveals, section readiness, and animation cleanup.
 */

import { act, cleanup, render, screen } from "@testing-library/react";
import { StrictMode, useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HOMEPAGE_SECTION_REVEAL_START } from "../useHomepageAnimations";
import { useRecipeSectionAnimations } from "../useRecipeSectionAnimations";

const animationMocks = vi.hoisted(() => {
  const revert = vi.fn();
  const kill = vi.fn();

  const createTimeline = vi.fn(() => ({
    from: vi.fn().mockReturnThis(),
    fromTo: vi.fn().mockReturnThis(),
    call: vi.fn().mockReturnThis(),
    duration: vi.fn(() => 1),
    play: vi.fn().mockReturnThis(),
    progress: vi.fn().mockReturnThis(),
    pause: vi.fn().mockReturnThis(),
  }));

  return {
    context: vi.fn((callback: () => void) => {
      callback();

      return { revert };
    }),
    createTimeline,
    createScrollTrigger: vi.fn<
      (settings: {
        trigger: HTMLElement;
        start: string;
        once: boolean;
        onEnter: () => void;
      }) => object
    >(() => ({})),
    delayedCall: vi.fn<
      (delay: number, callback: () => void) => { kill: typeof kill }
    >(() => ({ kill })),
    registerPlugin: vi.fn(),
    revert,
    kill,
  };
});

vi.mock("gsap", () => ({
  default: {
    context: animationMocks.context,
    delayedCall: animationMocks.delayedCall,
    registerPlugin: animationMocks.registerPlugin,
    timeline: animationMocks.createTimeline,
  },
}));

vi.mock("gsap/ScrollTrigger", () => ({
  ScrollTrigger: {
    create: animationMocks.createScrollTrigger,
  },
}));

vi.mock("../useHomepageAnimations", () => ({
  HOMEPAGE_SECTION_REVEAL_START: 1.95,
}));

const MOTION_QUERY = "(prefers-reduced-motion: reduce)";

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
 * Sets the vertical position of recipe sections for testing.
 *
 * @param top - The section's distance from the top of the viewport.
 */
function mockSectionPosition(top: number) {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    x: 0,
    y: top,
    top,
    bottom: top + 300,
    left: 0,
    right: 800,
    width: 800,
    height: 300,
    toJSON: () => ({}),
  });
}

/**
 * Displays recipe section animation targets for testing.
 *
 * @param props - The current search query and whether My Recipes is displayed.
 * @returns The recipe section animation test component.
 */
function RecipeSectionAnimationTest({
  searchQuery = "",
  showMyRecipes = false,
}: {
  searchQuery?: string;
  showMyRecipes?: boolean;
}) {
  const menuRef = useRef<HTMLDivElement>(null);

  const readySections = useRecipeSectionAnimations(
    menuRef,
    Boolean(searchQuery),
    showMyRecipes ? ["italian", "my-recipes"] : ["italian"],
  );

  return (
    <div ref={menuRef}>
      {searchQuery ? (
        <p>Search results for {searchQuery}</p>
      ) : (
        <>
          <section data-recipe-section="italian">
            <h2 data-recipe-section-heading>Italian</h2>

            <button data-recipe-section-controls>Gallery</button>

            <button>
              <span data-recipe-name>Homemade Pasta</span>
              <span data-recipe-price>$5</span>
            </button>

            <hr data-recipe-section-divider />

            <p data-testid="section-readiness">
              {readySections.has("italian") ? "Ready" : "Waiting"}
            </p>
          </section>

          {showMyRecipes && (
            <section data-recipe-section="my-recipes">
              <h2 data-recipe-section-heading>My Recipes</h2>

              <p data-testid="my-recipes-readiness">
                {readySections.has("my-recipes") ? "Ready" : "Waiting"}
              </p>
            </section>
          )}
        </>
      )}
    </div>
  );
}

/**
 * Starts a section's scroll reveal and marks its recipes as ready.
 */
function revealSection() {
  const [trigger] = animationMocks.createScrollTrigger.mock.calls[0];

  const timeline = animationMocks.createTimeline.mock.results[0].value;

  const [markSectionReady] = timeline.call.mock.calls[0];

  act(() => {
    trigger.onEnter();
    markSectionReady();
  });
}

beforeEach(() => {
  vi.clearAllMocks();

  mockMotionPreference();
  mockSectionPosition(2000);

  vi.stubGlobal("scrollY", 0);
  vi.stubGlobal("innerHeight", 800);
});

afterEach(() => {
  cleanup();

  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("useRecipeSectionAnimations", () => {
  describe("section reveals", () => {
    it("coordinates initially visible sections with the homepage entrance", () => {
      mockSectionPosition(400);

      render(<RecipeSectionAnimationTest />);

      const timeline = animationMocks.createTimeline.mock.results[0].value;

      expect(animationMocks.delayedCall).toHaveBeenCalledWith(
        HOMEPAGE_SECTION_REVEAL_START,
        expect.any(Function),
      );

      expect(timeline.play).not.toHaveBeenCalled();

      const [, startReveal] = animationMocks.delayedCall.mock.calls[0];

      act(() => {
        startReveal();
      });

      expect(timeline.play).toHaveBeenCalledTimes(1);
    });

    it("reveals sections and makes recipes ready when they enter the viewport", () => {
      render(<RecipeSectionAnimationTest />);

      const timeline = animationMocks.createTimeline.mock.results[0].value;
      const [trigger] = animationMocks.createScrollTrigger.mock.calls[0];
      const [markSectionReady] = timeline.call.mock.calls[0];

      expect(trigger.once).toBe(true);
      expect(animationMocks.delayedCall).not.toHaveBeenCalled();
      expect(timeline.play).not.toHaveBeenCalled();

      expect(screen.getByTestId("section-readiness")).toHaveTextContent(
        "Waiting",
      );

      act(() => {
        trigger.onEnter();
      });

      expect(timeline.play).toHaveBeenCalledTimes(1);

      expect(screen.getByTestId("section-readiness")).toHaveTextContent(
        "Waiting",
      );

      act(() => {
        markSectionReady();
      });

      expect(screen.getByTestId("section-readiness")).toHaveTextContent(
        "Ready",
      );
    });

    it("finishes the initial reveal when users scroll past a section", () => {
      mockSectionPosition(400);

      render(<RecipeSectionAnimationTest />);

      const timeline = animationMocks.createTimeline.mock.results[0].value;

      const [trigger] = animationMocks.createScrollTrigger.mock.calls[0];

      act(() => {
        trigger.onEnter();
      });

      expect(animationMocks.kill).toHaveBeenCalledTimes(1);
      expect(timeline.progress).toHaveBeenCalledWith(1);
      expect(timeline.pause).toHaveBeenCalledTimes(1);

      expect(screen.getByTestId("section-readiness")).toHaveTextContent(
        "Ready",
      );
    });
  });

  describe("section lifecycle", () => {
    it("does not register animations again on unrelated rerenders or search input changes", () => {
      const { rerender } = render(<RecipeSectionAnimationTest />);

      rerender(<RecipeSectionAnimationTest />);

      expect(animationMocks.createTimeline).toHaveBeenCalledTimes(1);
      expect(animationMocks.createScrollTrigger).toHaveBeenCalledTimes(1);

      rerender(<RecipeSectionAnimationTest searchQuery="P" />);
      rerender(<RecipeSectionAnimationTest searchQuery="Pasta" />);

      expect(animationMocks.createTimeline).toHaveBeenCalledTimes(1);
      expect(animationMocks.createScrollTrigger).toHaveBeenCalledTimes(1);
      expect(animationMocks.revert).toHaveBeenCalledTimes(1);
    });

    it("registers unrevealed sections again after clearing a search", () => {
      mockSectionPosition(400);

      const { rerender } = render(<RecipeSectionAnimationTest />);

      rerender(<RecipeSectionAnimationTest searchQuery="Pasta" />);

      expect(animationMocks.revert).toHaveBeenCalledTimes(1);

      expect(
        screen.queryByRole("heading", { name: "Italian" }),
      ).not.toBeInTheDocument();

      rerender(<RecipeSectionAnimationTest />);

      expect(animationMocks.createTimeline).toHaveBeenCalledTimes(2);

      expect(animationMocks.delayedCall).toHaveBeenCalledTimes(1);

      expect(animationMocks.createScrollTrigger).toHaveBeenCalledTimes(2);
    });

    it("does not replay revealed sections after clearing a search", () => {
      const { rerender } = render(<RecipeSectionAnimationTest />);

      revealSection();

      rerender(<RecipeSectionAnimationTest searchQuery="Pasta" />);

      rerender(<RecipeSectionAnimationTest />);

      expect(animationMocks.createTimeline).toHaveBeenCalledTimes(1);

      expect(screen.getByTestId("section-readiness")).toHaveTextContent(
        "Ready",
      );
    });

    it("reveals newly added sections without replaying existing sections", () => {
      const { rerender } = render(<RecipeSectionAnimationTest />);

      revealSection();

      rerender(<RecipeSectionAnimationTest showMyRecipes />);

      expect(animationMocks.createTimeline).toHaveBeenCalledTimes(2);
      expect(animationMocks.createScrollTrigger).toHaveBeenCalledTimes(2);

      expect(screen.getByTestId("section-readiness")).toHaveTextContent(
        "Ready",
      );

      expect(screen.getByTestId("my-recipes-readiness")).toHaveTextContent(
        "Waiting",
      );

      const [trigger] = animationMocks.createScrollTrigger.mock.calls[1];
      const timeline = animationMocks.createTimeline.mock.results[1].value;
      const [markSectionReady] = timeline.call.mock.calls[0];

      act(() => {
        trigger.onEnter();
        markSectionReady();
      });

      expect(timeline.play).toHaveBeenCalledTimes(1);

      expect(screen.getByTestId("my-recipes-readiness")).toHaveTextContent(
        "Ready",
      );
    });
  });

  describe("reduced motion", () => {
    it("makes recipes ready without animations when reduced motion is enabled", () => {
      mockMotionPreference(true);

      render(<RecipeSectionAnimationTest />);

      expect(animationMocks.createTimeline).not.toHaveBeenCalled();

      expect(animationMocks.createScrollTrigger).not.toHaveBeenCalled();

      expect(screen.getByTestId("section-readiness")).toHaveTextContent(
        "Ready",
      );
    });

    it("stops animations and makes recipes ready when reduced motion is enabled", () => {
      const motionPreference = mockMotionPreference();

      render(<RecipeSectionAnimationTest />);

      act(() => {
        motionPreference.dispatchEvent(
          Object.assign(new Event("change"), {
            matches: true,
          }),
        );
      });

      expect(animationMocks.revert).toHaveBeenCalledTimes(1);

      expect(screen.getByTestId("section-readiness")).toHaveTextContent(
        "Ready",
      );
    });
  });

  describe("animation cleanup", () => {
    it("cleans up animations and event listeners when unmounted", () => {
      const motionPreference = mockMotionPreference();

      const { unmount } = render(<RecipeSectionAnimationTest />);

      unmount();

      expect(animationMocks.revert).toHaveBeenCalledTimes(1);

      expect(motionPreference.removeEventListener).toHaveBeenCalledWith(
        "change",
        expect.any(Function),
      );
    });

    it("preserves the initial entrance delay in React Strict Mode", () => {
      mockSectionPosition(400);

      render(
        <StrictMode>
          <RecipeSectionAnimationTest />
        </StrictMode>,
      );

      expect(animationMocks.createTimeline).toHaveBeenCalledTimes(2);

      expect(animationMocks.delayedCall).toHaveBeenCalledTimes(2);

      expect(animationMocks.revert).toHaveBeenCalledTimes(1);
    });
  });
});
