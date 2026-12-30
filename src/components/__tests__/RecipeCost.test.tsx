/**
 * Tests À La Carte's recipe cost display.
 * Verifies complete, partial, and unavailable recipe cost estimates.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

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

describe("RecipeCost", () => {
  it("displays the estimated recipe cost and cost per serving", () => {
    render(<RecipeCost estimate={COMPLETE_ESTIMATE} />);

    expect(screen.getByText("Estimated recipe cost")).toBeInTheDocument();

    expect(screen.getByText("$1.72")).toBeInTheDocument();

    expect(screen.getByText("$0.43 per serving")).toBeInTheDocument();
  });

  it("displays only the total cost when the serving size is unknown", () => {
    render(
      <RecipeCost
        estimate={{
          ...COMPLETE_ESTIMATE,
          servings: null,
          costPerServing: null,
        }}
      />,
    );

    expect(screen.getByText("$1.72")).toBeInTheDocument();

    expect(screen.queryByText(/per serving/i)).not.toBeInTheDocument();
  });

  it("clearly identifies a partial cost estimate", () => {
    render(<RecipeCost estimate={PARTIAL_ESTIMATE} />);

    expect(
      screen.getByText("Estimated cost of priced ingredients"),
    ).toBeInTheDocument();

    expect(screen.getByText("$1.25")).toBeInTheDocument();

    expect(screen.getByText("3 of 4 ingredients priced")).toBeInTheDocument();

    expect(screen.queryByText("Estimated recipe cost")).not.toBeInTheDocument();

    expect(screen.queryByText(/per serving/i)).not.toBeInTheDocument();
  });

  it("does not display pricing when the estimate is unavailable", () => {
    const { container } = render(
      <RecipeCost estimate={UNAVAILABLE_ESTIMATE} />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("does not display pricing when the estimate is null", () => {
    const { container } = render(<RecipeCost estimate={null} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("does not display pricing when the estimate is undefined", () => {
    const { container } = render(<RecipeCost estimate={undefined} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("displays a valid zero-cost estimate", () => {
    render(
      <RecipeCost
        estimate={{
          ...COMPLETE_ESTIMATE,
          totalCost: 0,
          knownSubtotal: 0,
          costPerServing: 0,
        }}
      />,
    );

    expect(screen.getByText("$0.00")).toBeInTheDocument();

    expect(screen.getByText("$0.00 per serving")).toBeInTheDocument();
  });
});
