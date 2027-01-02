/**
 * À La Carte's recipe pagination animation tests.
 * Checks page changes, reduced motion, and animation cleanup.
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

import { useRecipePaginationAnimations } from "../useRecipePaginationAnimations";

const animationMocks = vi.hoisted(() => ({
  to: vi.fn(),
  fromTo: vi.fn(),
  set: vi.fn(),
  kill: vi.fn(),
}));

vi.mock("gsap", () => ({
  default: {
    to: animationMocks.to,
    fromTo: animationMocks.fromTo,
    set: animationMocks.set,
  },
}));

const MOTION_QUERY = "(prefers-reduced-motion: reduce)";

const recipeSections = [
  {
    id: "italian",
    title: "Italian",
    pages: [
      ["Homemade Pasta", "Margherita Pizza"],
      ["Mushroom Risotto", "Spinach Ravioli"],
    ],
  },
  {
    id: "mexican",
    title: "Mexican",
    pages: [
      ["Chicken Tacos", "Cheese Quesadillas"],
      ["Vegetable Burrito", "Chicken Enchiladas"],
    ],
  },
];

/**
 * Finishes the animation that hides the current recipes.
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
 * Finishes the animation that reveals the new recipes.
 *
 * @param index - The animation to finish.
 */
function finishIncomingAnimation(index = 0) {
  const [, , settings] = animationMocks.fromTo.mock.calls[index];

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
 * Displays recipe sections with pagination controls for testing.
 *
 * @param props - The current search and gallery settings.
 * @returns The recipe pagination test component.
 */
function RecipePaginationAnimationTest({
  isSearching = false,
  isGallery = false,
}: {
  isSearching?: boolean;
  isGallery?: boolean;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [sectionPages, setSectionPages] = useState<Record<string, number>>({});

  const animatePageChange = useRecipePaginationAnimations(
    menuRef,
    sectionPages,
    isSearching,
  );

  return (
    <div ref={menuRef}>
      {isSearching ? (
        <p>Search Results</p>
      ) : (
        recipeSections.map((section) => {
          const currentPage = sectionPages[section.id] ?? 0;

          return (
            <section
              key={section.id}
              aria-label={section.title}
              data-recipe-section={section.id}
            >
              <h2>{section.title}</h2>

              {isGallery ? (
                <p>Gallery View</p>
              ) : (
                <>
                  <div data-recipe-list>
                    {section.pages[currentPage].map((recipe) => (
                      <button key={recipe} data-recipe-row>
                        {recipe}
                      </button>
                    ))}
                  </div>

                  <button
                    disabled={currentPage === 0}
                    onClick={() =>
                      animatePageChange(
                        section.id,
                        currentPage,
                        currentPage - 1,
                        () =>
                          setSectionPages((previous) => ({
                            ...previous,
                            [section.id]: currentPage - 1,
                          })),
                      )
                    }
                  >
                    Previous
                  </button>

                  <button
                    disabled={currentPage === section.pages.length - 1}
                    onClick={() =>
                      animatePageChange(
                        section.id,
                        currentPage,
                        currentPage + 1,
                        () =>
                          setSectionPages((previous) => ({
                            ...previous,
                            [section.id]: currentPage + 1,
                          })),
                      )
                    }
                  >
                    Next
                  </button>
                </>
              )}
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

  animationMocks.fromTo.mockReturnValue({
    kill: animationMocks.kill,
  });

  mockMotionPreference();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("useRecipePaginationAnimations", () => {
  describe("page changes", () => {
    it("fades out the current recipes before revealing the next page", () => {
      render(<RecipePaginationAnimationTest />);

      const section = screen.getByRole("region", { name: "Italian" });

      fireEvent.click(within(section).getByRole("button", { name: "Next" }));

      expect(animationMocks.to).toHaveBeenCalledTimes(1);
      expect(animationMocks.fromTo).not.toHaveBeenCalled();

      expect(screen.getByText("Homemade Pasta")).toBeInTheDocument();
      expect(screen.queryByText("Mushroom Risotto")).not.toBeInTheDocument();

      finishOutgoingAnimation();

      expect(screen.queryByText("Homemade Pasta")).not.toBeInTheDocument();
      expect(screen.getByText("Mushroom Risotto")).toBeInTheDocument();

      expect(animationMocks.fromTo).toHaveBeenCalledWith(
        expect.any(NodeList),
        expect.objectContaining({
          opacity: 0,
          y: 8,
        }),
        expect.objectContaining({
          opacity: 1,
          y: 0,
          clearProps: "opacity,transform",
        }),
      );

      finishIncomingAnimation();
    });

    it("reveals recipes from above when returning to the previous page", () => {
      render(<RecipePaginationAnimationTest />);

      const section = screen.getByRole("region", { name: "Italian" });

      fireEvent.click(within(section).getByRole("button", { name: "Next" }));

      finishOutgoingAnimation();
      finishIncomingAnimation();

      fireEvent.click(
        within(section).getByRole("button", { name: "Previous" }),
      );

      finishOutgoingAnimation(1);

      expect(screen.getByText("Homemade Pasta")).toBeInTheDocument();

      expect(animationMocks.fromTo).toHaveBeenLastCalledWith(
        expect.any(NodeList),
        expect.objectContaining({
          opacity: 0,
          y: -8,
        }),
        expect.objectContaining({
          opacity: 1,
          y: 0,
        }),
      );
    });

    it("animates page changes independently in each section", () => {
      render(<RecipePaginationAnimationTest />);

      const italianSection = screen.getByRole("region", { name: "Italian" });
      const mexicanSection = screen.getByRole("region", { name: "Mexican" });

      fireEvent.click(
        within(italianSection).getByRole("button", { name: "Next" }),
      );

      fireEvent.click(
        within(mexicanSection).getByRole("button", { name: "Next" }),
      );

      expect(animationMocks.to).toHaveBeenCalledTimes(2);

      expect(animationMocks.to.mock.calls[0][0]).toBe(
        italianSection.querySelector("[data-recipe-list]"),
      );

      expect(animationMocks.to.mock.calls[1][0]).toBe(
        mexicanSection.querySelector("[data-recipe-list]"),
      );

      finishOutgoingAnimation();

      expect(screen.getByText("Mushroom Risotto")).toBeInTheDocument();
      expect(screen.getByText("Chicken Tacos")).toBeInTheDocument();

      finishOutgoingAnimation(1);

      expect(screen.getByText("Vegetable Burrito")).toBeInTheDocument();
      expect(screen.getByText("Mushroom Risotto")).toBeInTheDocument();
    });

    it("ignores repeated clicks while changing to the same page", () => {
      render(<RecipePaginationAnimationTest />);

      const section = screen.getByRole("region", { name: "Italian" });
      const nextButton = within(section).getByRole("button", { name: "Next" });

      fireEvent.click(nextButton);
      fireEvent.click(nextButton);
      fireEvent.click(nextButton);

      expect(animationMocks.to).toHaveBeenCalledTimes(1);

      finishOutgoingAnimation();

      expect(animationMocks.fromTo).toHaveBeenCalledTimes(1);
      expect(screen.getByText("Mushroom Risotto")).toBeInTheDocument();
    });

    it("stops the entrance animation when changing pages again", () => {
      render(<RecipePaginationAnimationTest />);

      const section = screen.getByRole("region", { name: "Italian" });

      fireEvent.click(within(section).getByRole("button", { name: "Next" }));

      finishOutgoingAnimation();

      fireEvent.click(
        within(section).getByRole("button", { name: "Previous" }),
      );

      expect(animationMocks.kill).toHaveBeenCalledTimes(1);

      finishOutgoingAnimation(1);

      expect(screen.getByText("Homemade Pasta")).toBeInTheDocument();
      expect(animationMocks.fromTo).toHaveBeenCalledTimes(2);
    });
  });

  describe("reduced motion", () => {
    it("changes pages without animations when reduced motion is enabled", () => {
      mockMotionPreference(true);

      render(<RecipePaginationAnimationTest />);

      const section = screen.getByRole("region", { name: "Italian" });

      fireEvent.click(within(section).getByRole("button", { name: "Next" }));

      expect(screen.getByText("Mushroom Risotto")).toBeInTheDocument();

      expect(animationMocks.to).not.toHaveBeenCalled();
      expect(animationMocks.fromTo).not.toHaveBeenCalled();
    });

    it("completes the page change when reduced motion is enabled during an animation", () => {
      const motionPreference = mockMotionPreference();

      render(<RecipePaginationAnimationTest />);

      const section = screen.getByRole("region", { name: "Italian" });

      fireEvent.click(within(section).getByRole("button", { name: "Next" }));

      act(() => {
        Object.assign(motionPreference, { matches: true });

        motionPreference.dispatchEvent(
          Object.assign(new Event("change"), { matches: true }),
        );
      });

      expect(animationMocks.kill).toHaveBeenCalledTimes(1);
      expect(screen.getByText("Mushroom Risotto")).toBeInTheDocument();
      expect(animationMocks.fromTo).not.toHaveBeenCalled();
    });
  });

  describe("animation cleanup", () => {
    it.each([
      ["gallery view", { isGallery: true }],
      ["search results", { isSearching: true }],
    ])("stops pagination animations when displaying %s", (_, props) => {
      const { rerender } = render(<RecipePaginationAnimationTest />);

      const section = screen.getByRole("region", { name: "Italian" });

      fireEvent.click(within(section).getByRole("button", { name: "Next" }));

      rerender(<RecipePaginationAnimationTest {...props} />);

      expect(animationMocks.kill).toHaveBeenCalledTimes(1);

      finishOutgoingAnimation();

      expect(animationMocks.fromTo).not.toHaveBeenCalled();

      rerender(<RecipePaginationAnimationTest />);

      expect(screen.getByText("Homemade Pasta")).toBeInTheDocument();
    });

    it("removes active animations and event listeners when unmounted", () => {
      const motionPreference = mockMotionPreference();

      const { unmount } = render(<RecipePaginationAnimationTest />);

      const section = screen.getByRole("region", { name: "Italian" });

      fireEvent.click(within(section).getByRole("button", { name: "Next" }));

      unmount();

      expect(animationMocks.kill).toHaveBeenCalledTimes(1);

      expect(motionPreference.removeEventListener).toHaveBeenCalledWith(
        "change",
        expect.any(Function),
      );
    });
  });
});
