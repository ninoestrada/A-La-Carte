/**
 * Tests À La Carte's homepage animations.
 * Verifies the entrance sequence, handwriting, and animation cleanup.
 */

import { MantineProvider } from "@mantine/core";
import { cleanup, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AnimatedMenuTitle from "@/components/AnimatedMenuTitle";

import { useHomepageAnimations } from "../useHomepageAnimations";

const animationMocks = vi.hoisted(() => {
  const revert = vi.fn();

  const timeline = {
    from: vi.fn().mockReturnThis(),
    fromTo: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
    to: vi.fn().mockReturnThis(),
  };

  return {
    context: vi.fn((callback: () => void) => {
      callback();

      return { revert };
    }),
    createTimeline: vi.fn(() => timeline),
    revert,
    set: vi.fn(),
    timeline,
  };
});

vi.mock("gsap", () => ({
  default: {
    context: animationMocks.context,
    set: animationMocks.set,
    timeline: animationMocks.createTimeline,
  },
}));

vi.mock("@/lib/fonts", () => ({
  greatVibes: {
    className: "great-vibes",
  },
}));

const motionQuery = "(prefers-reduced-motion: reduce)";

const originalStrokeLength = Object.getOwnPropertyDescriptor(
  SVGElement.prototype,
  "getTotalLength",
);

/**
 * Sets the user's reduced-motion preference.
 *
 * @param prefersReducedMotion - Whether reduced motion is enabled.
 * @returns The mocked media query.
 */
function mockMotionPreference(prefersReducedMotion = false) {
  const motionPreference = Object.assign(new EventTarget(), {
    matches: prefersReducedMotion,
    media: motionQuery,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }) as MediaQueryList;

  vi.spyOn(motionPreference, "addEventListener");
  vi.spyOn(motionPreference, "removeEventListener");

  vi.spyOn(window, "matchMedia").mockImplementation((query) => {
    if (query === motionQuery) {
      return motionPreference;
    }

    return {
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(() => true),
    };
  });

  return motionPreference;
}

/**
 * Displays the homepage animation targets for testing.
 *
 * @param props - The search query and navigation visibility.
 * @returns The homepage animation test component.
 */
function HomepageAnimationTest({
  searchQuery = "",
  showNavigation = true,
}: {
  searchQuery?: string;
  showNavigation?: boolean;
}) {
  const menuRef = useHomepageAnimations();

  return (
    <div ref={menuRef}>
      {showNavigation && (
        <nav>
          <button data-homepage-create-recipe>Create Recipe</button>

          <button data-homepage-search>Search</button>

          <button data-homepage-account>Account</button>
        </nav>
      )}

      <AnimatedMenuTitle />

      <p data-homepage-tagline>A collection of recipes</p>

      <p data-homepage-cost-note>Estimated ingredient costs (USD)</p>

      <hr data-homepage-divider />

      <p>{searchQuery}</p>
    </div>
  );
}

beforeEach(() => {
  vi.clearAllMocks();

  Object.defineProperty(SVGElement.prototype, "getTotalLength", {
    configurable: true,
    value: vi.fn(() => 100),
  });
});

afterEach(() => {
  cleanup();

  if (originalStrokeLength) {
    Object.defineProperty(
      SVGElement.prototype,
      "getTotalLength",
      originalStrokeLength,
    );
  } else {
    Reflect.deleteProperty(SVGElement.prototype, "getTotalLength");
  }

  vi.restoreAllMocks();
});

describe("useHomepageAnimations", () => {
  it("displays an accessible menu title", () => {
    mockMotionPreference();

    render(
      <MantineProvider>
        <HomepageAnimationTest />
      </MantineProvider>,
    );

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "À La Carte",
      }),
    ).toBeInTheDocument();
  });

  it("creates the entrance animation when the homepage mounts", () => {
    mockMotionPreference();

    render(
      <MantineProvider>
        <HomepageAnimationTest />
      </MantineProvider>,
    );

    expect(animationMocks.createTimeline).toHaveBeenCalledTimes(1);

    expect(animationMocks.timeline.fromTo).toHaveBeenCalledWith(
      "[data-homepage-tagline]",
      expect.any(Object),
      expect.any(Object),
      expect.any(Number),
    );

    expect(animationMocks.timeline.from).toHaveBeenCalledWith(
      "[data-homepage-divider]",
      expect.any(Object),
      expect.any(Number),
    );
  });

  it("skips navigation animations when navigation is not displayed", () => {
    mockMotionPreference();

    render(
      <MantineProvider>
        <HomepageAnimationTest showNavigation={false} />
      </MantineProvider>,
    );

    expect(animationMocks.createTimeline).toHaveBeenCalledTimes(1);

    expect(animationMocks.timeline.from).toHaveBeenCalledTimes(1);

    expect(animationMocks.timeline.from).toHaveBeenCalledWith(
      "[data-homepage-divider]",
      expect.any(Object),
      expect.any(Number),
    );

    expect(animationMocks.timeline.fromTo).toHaveBeenCalledTimes(2);
  });

  it("draws the main handwriting strokes in order", () => {
    mockMotionPreference();

    const { container } = render(
      <MantineProvider>
        <HomepageAnimationTest />
      </MantineProvider>,
    );

    const titleStrokes = Array.from(
      container.querySelectorAll("[data-homepage-title-stroke]"),
    );

    expect(titleStrokes).toHaveLength(9);

    const strokeAnimations = animationMocks.timeline.to.mock.calls.filter(
      ([target]) => titleStrokes.includes(target),
    );

    expect(strokeAnimations).toHaveLength(9);

    strokeAnimations.forEach(([target, settings, start], index) => {
      expect(target).toBe(titleStrokes[index]);

      expect(settings.strokeDashoffset).toBe(0);

      if (index > 0) {
        expect(start).toBeGreaterThan(strokeAnimations[index - 1][2]);
      }
    });
  });

  it("draws the accent after the supporting animations finish", () => {
    mockMotionPreference();

    const { container } = render(
      <MantineProvider>
        <HomepageAnimationTest />
      </MantineProvider>,
    );

    const accent = container.querySelector("[data-homepage-title-accent]");

    const accentAnimation = animationMocks.timeline.to.mock.calls.find(
      ([target]) => target === accent,
    );

    const dividerAnimation = animationMocks.timeline.from.mock.calls.find(
      ([target]) => target === "[data-homepage-divider]",
    );

    expect(accentAnimation).toBeDefined();
    expect(dividerAnimation).toBeDefined();

    const accentStart = accentAnimation![2];

    const dividerEnd = dividerAnimation![2] + dividerAnimation![1].duration;

    expect(accentStart).toBeGreaterThanOrEqual(dividerEnd - 0.000001);

    expect(accentAnimation![1].strokeDashoffset).toBe(0);
  });

  it("does not replay the entrance when the homepage rerenders", () => {
    mockMotionPreference();

    const { rerender } = render(
      <MantineProvider>
        <HomepageAnimationTest />
      </MantineProvider>,
    );

    rerender(
      <MantineProvider>
        <HomepageAnimationTest searchQuery="Pasta" />
      </MantineProvider>,
    );

    expect(animationMocks.createTimeline).toHaveBeenCalledTimes(1);
  });

  it("skips animations when reduced motion is enabled", () => {
    mockMotionPreference(true);

    render(
      <MantineProvider>
        <HomepageAnimationTest />
      </MantineProvider>,
    );

    expect(animationMocks.createTimeline).not.toHaveBeenCalled();

    expect(
      screen.getByRole("heading", {
        name: "À La Carte",
      }),
    ).toBeInTheDocument();
  });

  it("stops the entrance when reduced motion is enabled during playback", () => {
    const motionPreference = mockMotionPreference();

    render(
      <MantineProvider>
        <HomepageAnimationTest />
      </MantineProvider>,
    );

    motionPreference.dispatchEvent(
      Object.assign(new Event("change"), {
        matches: true,
      }),
    );

    expect(animationMocks.revert).toHaveBeenCalledTimes(1);
  });

  it("cleans up animations and event listeners when unmounted", () => {
    const motionPreference = mockMotionPreference();

    const { unmount } = render(
      <MantineProvider>
        <HomepageAnimationTest />
      </MantineProvider>,
    );

    unmount();

    expect(animationMocks.revert).toHaveBeenCalledTimes(1);

    expect(motionPreference.removeEventListener).toHaveBeenCalledWith(
      "change",
      expect.any(Function),
    );
  });

  it("supports React Strict Mode without suppressing the entrance", () => {
    mockMotionPreference();

    render(
      <StrictMode>
        <MantineProvider>
          <HomepageAnimationTest />
        </MantineProvider>
      </StrictMode>,
    );

    expect(animationMocks.createTimeline).toHaveBeenCalledTimes(2);

    expect(animationMocks.revert).toHaveBeenCalledTimes(1);
  });
});
