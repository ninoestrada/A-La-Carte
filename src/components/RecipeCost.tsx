/**
 * À La Carte's recipe cost display.
 * Displays estimated recipe costs, costs per serving, and partial cost estimates.
 */

import { cormorant } from "@/lib/fonts";
import type { RecipeCostEstimate } from "@/lib/pricing/types";

import classes from "./RecipeCost.module.css";

interface RecipeCostProps {
  estimate: RecipeCostEstimate | null | undefined;
}

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

/**
 * Displays the available cost estimates for a recipe.
 *
 * @param props - The estimated recipe cost.
 * @returns The recipe cost display or null if unavailable.
 */
export default function RecipeCost({ estimate }: RecipeCostProps) {
  const hasCompleteEstimate =
    estimate?.status === "complete" && estimate.totalCost !== null;

  const hasPartialEstimate =
    estimate?.status === "partial" && estimate.knownSubtotal !== null;

  if (!hasCompleteEstimate && !hasPartialEstimate) {
    return null;
  }

  const label = hasPartialEstimate
    ? "Estimated cost of priced ingredients"
    : "Estimated recipe cost";

  const cost = hasCompleteEstimate
    ? estimate.totalCost
    : estimate.knownSubtotal;

  return (
    <div className={`${cormorant.className} ${classes.recipeCost}`}>
      <span className={classes.costLabel}>{label}</span>

      <span className={classes.costAmount}>
        {currencyFormatter.format(cost!)}
      </span>

      {hasCompleteEstimate && estimate.costPerServing !== null && (
        <span className={classes.costDetail}>
          {currencyFormatter.format(estimate.costPerServing)} per serving
        </span>
      )}

      {hasPartialEstimate && (
        <span className={classes.costDetail}>
          {estimate.pricedIngredientCount} of {estimate.ingredientCount}{" "}
          ingredients priced
        </span>
      )}
    </div>
  );
}
