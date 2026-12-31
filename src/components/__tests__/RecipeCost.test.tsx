/**
 * Tests À La Carte's recipe cost display.
 * Verifies cost estimates, display variants, and cost toggle behavior.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { RecipeCostEstimate } from "@/lib/pricing/types";

import RecipeCost from "../RecipeCost";

vi.mock("@/lib/fonts", () => ({
  cormorant: {
    className: "cormorant",
  },
  greatVibes: {
    className: "great-vibes",
  },
}));

const COMPLETE_ESTIMATE: RecipeCostEstimate = {
  status: "complete",
  totalCost: 1.72,
  knownSubtotal: 1.72,
  costPerServing: 0.43,
  servings: 4,
  ingredientCount: 4,
  pricedIngredientCount: 4,
  unpricedIngredients: [],
};

const PARTIAL_ESTIMATE: RecipeCostEstimate = {
  status: "partial",
  totalCost: null,
  knownSubtotal: 1.25,
  costPerServing: null,
  servings: 4,
  ingredientCount: 4,
  pricedIngredientCount: 3,
  unpricedIngredients: [
    {
      name: "Garlic",
      reason: "unmatched-ingredient",
    },
  ],
};

const UNAVAILABLE_ESTIMATE: RecipeCostEstimate = {
  status: "unavailable",
  totalCost: null,
  knownSubtotal: null,
  costPerServing: null,
  servings: null,
  ingredientCount: 1,
  pricedIngredientCount: 0,
  unpricedIngredients: [
    {
      name: "Yellow Beans",
      reason: "unmatched-ingredient",
    },
  ],
};

const UNKNOWN_SERVINGS_ESTIMATE: RecipeCostEstimate = {
  ...COMPLETE_ESTIMATE,
  servings: null,
  costPerServing: null,
};

const ZERO_COST_ESTIMATE: RecipeCostEstimate = {
  ...COMPLETE_ESTIMATE,
  totalCost: 0,
  knownSubtotal: 0,
  costPerServing: 0,
};

/**
 * Sets whether the user prefers reduced motion.
 *
 * @param prefersReducedMotion - Whether reduced motion is enabled.
 */
function mockMotionPreference(prefersReducedMotion: boolean) {
  vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
    matches:
      query === "(prefers-reduced-motion: reduce)" && prefersReducedMotion,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(() => true),
  }));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("RecipeCost", () => {
  describe("Default display", () => {
    it("displays the total recipe cost by default", () => {
      render(<RecipeCost estimate={COMPLETE_ESTIMATE} />);

      expect(screen.getByText("$1.72")).toBeInTheDocument();

      expect(screen.getByRole("status")).toHaveTextContent(
        "Estimated recipe cost: $1.72",
      );

      expect(screen.getByRole("button", { name: "Total" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );

      expect(
        screen.getByRole("button", { name: "Per serving" }),
      ).toHaveAttribute("aria-pressed", "false");
    });

    it("switches between the total cost and cost per serving", async () => {
      mockMotionPreference(false);

      render(<RecipeCost estimate={COMPLETE_ESTIMATE} />);

      const totalButton = screen.getByRole("button", {
        name: "Total",
      });

      const perServingButton = screen.getByRole("button", {
        name: "Per serving",
      });

      fireEvent.click(perServingButton);

      expect(perServingButton).toHaveAttribute("aria-pressed", "true");
      expect(totalButton).toHaveAttribute("aria-pressed", "false");

      expect(screen.getByRole("status")).toHaveTextContent(
        "Estimated cost per serving: $0.43",
      );

      await waitFor(() => {
        expect(screen.getByText("$0.43")).toBeInTheDocument();
      });

      fireEvent.click(totalButton);

      expect(totalButton).toHaveAttribute("aria-pressed", "true");
      expect(perServingButton).toHaveAttribute("aria-pressed", "false");

      expect(screen.getByRole("status")).toHaveTextContent(
        "Estimated recipe cost: $1.72",
      );

      await waitFor(() => {
        expect(screen.getByText("$1.72")).toBeInTheDocument();
      });
    });

    it("displays only the total cost when the serving size is unknown", () => {
      render(<RecipeCost estimate={UNKNOWN_SERVINGS_ESTIMATE} />);

      expect(screen.getByText("Estimated recipe cost")).toBeInTheDocument();
      expect(screen.getByText("$1.72")).toBeInTheDocument();
      expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });

    it("clearly identifies a partial cost estimate", () => {
      render(<RecipeCost estimate={PARTIAL_ESTIMATE} />);

      expect(
        screen.getByText("Estimated cost of priced ingredients"),
      ).toBeInTheDocument();

      expect(screen.getByText("$1.25")).toBeInTheDocument();

      expect(screen.getByText("3 of 4 ingredients priced")).toBeInTheDocument();

      expect(
        screen.queryByText("Estimated recipe cost"),
      ).not.toBeInTheDocument();

      expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });

    it("displays a valid zero-cost estimate", () => {
      mockMotionPreference(true);

      render(<RecipeCost estimate={ZERO_COST_ESTIMATE} />);

      expect(screen.getByText("$0.00")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Per serving" }));

      expect(screen.getByText("$0.00")).toBeInTheDocument();

      expect(screen.getByRole("status")).toHaveTextContent(
        "Estimated cost per serving: $0.00",
      );
    });
  });

  describe("Animation behavior", () => {
    it("updates the cost immediately when reduced motion is enabled", () => {
      mockMotionPreference(true);

      render(<RecipeCost estimate={COMPLETE_ESTIMATE} />);

      fireEvent.click(screen.getByRole("button", { name: "Per serving" }));

      expect(screen.getByText("$0.43")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Total" }));

      expect(screen.getByText("$1.72")).toBeInTheDocument();
    });

    it("displays the correct cost after rapid switching", async () => {
      mockMotionPreference(false);

      render(<RecipeCost estimate={COMPLETE_ESTIMATE} />);

      const totalButton = screen.getByRole("button", {
        name: "Total",
      });

      const perServingButton = screen.getByRole("button", {
        name: "Per serving",
      });

      fireEvent.click(perServingButton);
      fireEvent.click(totalButton);
      fireEvent.click(perServingButton);

      expect(perServingButton).toHaveAttribute("aria-pressed", "true");
      expect(totalButton).toHaveAttribute("aria-pressed", "false");

      await waitFor(() => {
        expect(screen.getByText("$0.43")).toBeInTheDocument();
      });

      expect(screen.getByRole("status")).toHaveTextContent(
        "Estimated cost per serving: $0.43",
      );
    });
  });

  describe("Compact display", () => {
    it.each([
      {
        description: "a complete estimate",
        estimate: COMPLETE_ESTIMATE,
        expectedText: "Est. $1.72",
      },
      {
        description: "an unknown serving size",
        estimate: UNKNOWN_SERVINGS_ESTIMATE,
        expectedText: "Est. $1.72",
      },
      {
        description: "a partial estimate",
        estimate: PARTIAL_ESTIMATE,
        expectedText: "Priced ingredients: $1.25 (3 of 4)",
      },
      {
        description: "a zero-cost estimate",
        estimate: ZERO_COST_ESTIMATE,
        expectedText: "Est. $0.00",
      },
    ])(
      "displays $description without a toggle",
      ({ estimate, expectedText }) => {
        render(<RecipeCost estimate={estimate} variant="compact" />);

        expect(screen.getByText(expectedText)).toBeInTheDocument();
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
      },
    );
  });

  describe("Unavailable estimates", () => {
    it.each([
      {
        description: "unavailable",
        estimate: UNAVAILABLE_ESTIMATE,
      },
      {
        description: "null",
        estimate: null,
      },
      {
        description: "undefined",
        estimate: undefined,
      },
    ])(
      "hides both display variants when the estimate is $description",
      ({ estimate }) => {
        const { container, rerender } = render(
          <RecipeCost estimate={estimate} />,
        );

        expect(container).toBeEmptyDOMElement();

        rerender(<RecipeCost estimate={estimate} variant="compact" />);

        expect(container).toBeEmptyDOMElement();
      },
    );
  });
});
