/**
 * À La Carte's recipe cost display.
 * Shows estimated recipe costs and allows users to switch between the full cost and cost per serving.
 */

"use client";

import { useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";

import { cormorant } from "@/lib/fonts";
import type { RecipeCostEstimate } from "@/lib/pricing/types";

import classes from "./RecipeCost.module.css";

interface RecipeCostProps {
  estimate: RecipeCostEstimate | null | undefined;
  variant?: "default" | "compact";
}

type RecipeCostView = "total" | "perServing";

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const totalCostLabel = "Estimated recipe cost";
const perServingCostLabel = "Estimated cost per serving";

/**
 * Displays the available cost estimates for a recipe.
 *
 * @param props - The estimated recipe cost.
 * @returns The recipe cost display or null if unavailable.
 */
export default function RecipeCost({
  estimate,
  variant = "default",
}: RecipeCostProps) {
  const [selectedCostView, setSelectedCostView] =
    useState<RecipeCostView>("total");

  const indicatorRef = useRef<HTMLSpanElement>(null);
  const amountRef = useRef<HTMLSpanElement>(null);
  const totalLabelRef = useRef<HTMLSpanElement>(null);
  const perServingLabelRef = useRef<HTMLSpanElement>(null);

  const previousCostView = useRef<RecipeCostView | null>(null);
  const animatedCost = useRef({ value: 0 });

  const hasCompleteEstimate =
    estimate?.status === "complete" && estimate.totalCost !== null;

  const hasPartialEstimate =
    estimate?.status === "partial" && estimate.knownSubtotal !== null;

  const canToggleCost =
    variant === "default" &&
    hasCompleteEstimate &&
    estimate.costPerServing !== null;

  const isPerServing = canToggleCost && selectedCostView === "perServing";

  const label = hasPartialEstimate
    ? "Estimated cost of priced ingredients"
    : isPerServing
      ? perServingCostLabel
      : totalCostLabel;

  const cost = hasCompleteEstimate
    ? isPerServing
      ? estimate.costPerServing
      : estimate.totalCost
    : hasPartialEstimate
      ? estimate.knownSubtotal
      : null;

  useLayoutEffect(() => {
    const indicator = indicatorRef.current;
    const amount = amountRef.current;
    const totalLabel = totalLabelRef.current;
    const perServingLabel = perServingLabelRef.current;

    if (
      !canToggleCost ||
      cost === null ||
      !indicator ||
      !amount ||
      !totalLabel ||
      !perServingLabel
    ) {
      previousCostView.current = null;
      return;
    }

    const motionPreference = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );

    const targetPosition = isPerServing ? 100 : 0;

    const activeLabel = isPerServing ? perServingLabel : totalLabel;

    const inactiveLabel = isPerServing ? totalLabel : perServingLabel;

    const hasChangedView =
      previousCostView.current !== null &&
      previousCostView.current !== selectedCostView;

    previousCostView.current = selectedCostView;

    const updateAmount = () => {
      amount.textContent = currencyFormatter.format(animatedCost.current.value);
    };

    const setFinalValues = () => {
      animatedCost.current.value = cost;

      updateAmount();

      gsap.set(indicator, {
        xPercent: targetPosition,
      });

      gsap.set(activeLabel, {
        opacity: 1,
        y: 0,
      });

      gsap.set(inactiveLabel, {
        opacity: 0,
        y: 0,
      });
    };

    if (!hasChangedView || motionPreference.matches) {
      setFinalValues();
      return;
    }

    updateAmount();

    const timeline = gsap.timeline({
      defaults: {
        ease: "power3.out",
        overwrite: "auto",
      },
    });

    timeline
      .to(
        indicator,
        {
          xPercent: targetPosition,
          duration: 0.45,
        },
        0,
      )
      .to(
        animatedCost.current,
        {
          value: cost,
          duration: 0.55,
          onUpdate: updateAmount,
          onComplete: updateAmount,
        },
        0,
      )
      .to(
        inactiveLabel,
        {
          opacity: 0,
          y: -3,
          duration: 0.14,
        },
        0,
      )
      .to(
        activeLabel,
        {
          opacity: 1,
          y: 0,
          duration: 0.18,
        },
        0.14,
      );

    const handleMotionPreferenceChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        timeline.kill();
        setFinalValues();
      }
    };

    motionPreference.addEventListener("change", handleMotionPreferenceChange);

    return () => {
      timeline.kill();

      motionPreference.removeEventListener(
        "change",
        handleMotionPreferenceChange,
      );
    };
  }, [canToggleCost, cost, isPerServing, selectedCostView]);

  if (cost === null) {
    return null;
  }

  if (variant === "compact") {
    return (
      <span className={classes.compactCost}>
        {hasPartialEstimate
          ? `Priced ingredients: ${currencyFormatter.format(cost)} (${estimate.pricedIngredientCount} of ${estimate.ingredientCount})`
          : `Est. ${currencyFormatter.format(cost)}`}
      </span>
    );
  }

  return (
    <div className={`${cormorant.className} ${classes.recipeCost}`}>
      {canToggleCost ? (
        <>
          <div className={classes.costSummary} aria-hidden="true">
            <div className={classes.costLabels}>
              <span ref={totalLabelRef} className={classes.costLabel}>
                {totalCostLabel}
              </span>

              <span
                ref={perServingLabelRef}
                className={`${classes.costLabel} ${classes.perServingLabel}`}
              >
                {perServingCostLabel}
              </span>
            </div>

            <span ref={amountRef} className={classes.costAmount}>
              {currencyFormatter.format(cost)}
            </span>
          </div>

          <span className={classes.screenReaderOnly} role="status">
            {label}: {currencyFormatter.format(cost)}
          </span>

          <div
            className={classes.costToggle}
            role="group"
            aria-label="Recipe cost view"
          >
            <span
              ref={indicatorRef}
              className={classes.costToggleIndicator}
              aria-hidden="true"
            />

            <button
              type="button"
              className={classes.costToggleButton}
              aria-pressed={selectedCostView === "total"}
              onClick={() => setSelectedCostView("total")}
            >
              Total
            </button>

            <button
              type="button"
              className={classes.costToggleButton}
              aria-pressed={selectedCostView === "perServing"}
              onClick={() => setSelectedCostView("perServing")}
            >
              Per serving
            </button>
          </div>
        </>
      ) : (
        <div className={classes.staticCostSummary}>
          <span className={classes.costLabel}>{label}</span>

          <span className={classes.costAmount}>
            {currencyFormatter.format(cost)}
          </span>
        </div>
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
