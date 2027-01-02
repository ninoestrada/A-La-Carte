/**
 * À La Carte's homepage animations.
 * Handles animations throughout the recipe menu.
 */

"use client";

import gsap from "gsap";
import { useLayoutEffect, useRef } from "react";

const TITLE_DURATION = 1.2;
const TITLE_START = 0.08;
const SUPPORTING_ELEMENTS_START = 1.1;
export const HOMEPAGE_SECTION_REVEAL_START = SUPPORTING_ELEMENTS_START + 0.85;

const ACCENT_START = SUPPORTING_ELEMENTS_START + 1.1;
const ACCENT_DURATION = 0.07;
const ACCENT_FINISH_DURATION = 0.09;

/**
 * Draws the handwritten menu title and adds the accent
 * as the finishing stroke.
 *
 * @param timeline - The homepage animation timeline.
 * @param menu - The recipe menu container.
 */
function animateMenuTitle(timeline: gsap.core.Timeline, menu: HTMLDivElement) {
  const titleStrokes = Array.from(
    menu.querySelectorAll<SVGPathElement>("[data-homepage-title-stroke]"),
  );

  const finishMask = menu.querySelector<SVGPathElement>(
    "[data-homepage-title-finish]",
  );

  const accentStroke = menu.querySelector<SVGPathElement>(
    "[data-homepage-title-accent]",
  );

  const accentFinishMask = menu.querySelector<SVGRectElement>(
    "[data-homepage-title-accent-finish]",
  );

  if (
    titleStrokes.length === 0 ||
    !finishMask ||
    !accentStroke ||
    !accentFinishMask ||
    typeof accentStroke.getTotalLength !== "function" ||
    titleStrokes.some((stroke) => typeof stroke.getTotalLength !== "function")
  ) {
    return;
  }

  const strokeLengths = titleStrokes.map((stroke) => stroke.getTotalLength());

  const totalStrokeLength = strokeLengths.reduce(
    (total, length) => total + length,
    0,
  );

  const accentLength = accentStroke.getTotalLength();

  if (totalStrokeLength === 0 || accentLength === 0) {
    return;
  }

  const handwritingDuration = TITLE_DURATION * 0.9;
  const finishDuration = TITLE_DURATION * 0.1;

  let strokeStart = TITLE_START;

  gsap.set([finishMask, accentFinishMask], {
    opacity: 0,
  });

  gsap.set(accentStroke, {
    strokeDasharray: `${accentLength} ${accentLength}`,
    strokeDashoffset: accentLength,
    opacity: 0,
  });

  titleStrokes.forEach((stroke, index) => {
    const strokeLength = strokeLengths[index];

    const strokeDuration =
      (strokeLength / totalStrokeLength) * handwritingDuration;

    gsap.set(stroke, {
      strokeDasharray: `${strokeLength} ${strokeLength}`,
      strokeDashoffset: strokeLength,
      opacity: 0,
    });

    timeline
      .set(
        stroke,
        {
          opacity: 1,
        },
        strokeStart,
      )
      .to(
        stroke,
        {
          strokeDashoffset: 0,
          duration: strokeDuration,
          ease: "none",
        },
        strokeStart,
      );

    strokeStart += strokeDuration;
  });

  timeline
    .to(
      finishMask,
      {
        opacity: 1,
        duration: finishDuration,
        ease: "sine.inOut",
      },
      TITLE_START + handwritingDuration,
    )
    .set(
      accentStroke,
      {
        opacity: 1,
      },
      ACCENT_START,
    )
    .to(
      accentStroke,
      {
        strokeDashoffset: 0,
        duration: ACCENT_DURATION,
        ease: "power1.in",
      },
      ACCENT_START,
    )
    .to(
      accentFinishMask,
      {
        opacity: 1,
        duration: ACCENT_FINISH_DURATION,
      },
      ACCENT_START + ACCENT_DURATION,
    );
}

/**
 * Animates the homepage menu when it first appears.
 *
 * @returns The menu container ref.
 */
export function useHomepageAnimations() {
  const menuRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const menu = menuRef.current;

    if (!menu) {
      return;
    }

    const motionPreference = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );

    if (motionPreference.matches) {
      return;
    }

    const context = gsap.context(() => {
      const timeline = gsap.timeline({
        defaults: {
          ease: "power3.out",
        },
      });

      animateMenuTitle(timeline, menu);

      timeline
        .fromTo(
          "[data-homepage-tagline]",
          {
            clipPath: "inset(100% 0% 0% 0%)",
            y: 18,
          },
          {
            clipPath: "inset(-20% 0% -20% 0%)",
            y: 0,
            duration: 0.6,
            clearProps: "clipPath,transform",
          },
          SUPPORTING_ELEMENTS_START,
        )
        .fromTo(
          "[data-homepage-cost-note]",
          {
            clipPath: "inset(100% 0% 0% 0%)",
            y: 14,
          },
          {
            clipPath: "inset(-20% 0% -20% 0%)",
            y: 0,
            duration: 0.55,
            clearProps: "clipPath,transform",
          },
          SUPPORTING_ELEMENTS_START + 0.25,
        )
        .from(
          "[data-homepage-divider]",
          {
            scaleX: 0,
            transformOrigin: "50% 50%",
            duration: 0.65,
            clearProps: "transform,transformOrigin",
          },
          SUPPORTING_ELEMENTS_START + 0.45,
        );

      const navigationAnimations = [
        {
          selector: "[data-homepage-create-recipe]",
          distance: -18,
          duration: 0.6,
          delay: 0.05,
        },
        {
          selector: "[data-homepage-search]",
          distance: 14,
          duration: 0.5,
          delay: 0.2,
        },
        {
          selector: "[data-homepage-account]",
          distance: 14,
          duration: 0.5,
          delay: 0.33,
        },
      ];

      navigationAnimations.forEach(
        ({ selector, distance, duration, delay }) => {
          const element = menu.querySelector(selector);

          if (!element) {
            return;
          }

          timeline.from(
            element,
            {
              opacity: 0,
              x: distance,
              duration,
              clearProps: "opacity,transform",
            },
            SUPPORTING_ELEMENTS_START + delay,
          );
        },
      );
    }, menu);

    const handleMotionPreferenceChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        context.revert();
      }
    };

    motionPreference.addEventListener("change", handleMotionPreferenceChange);

    return () => {
      context.revert();

      motionPreference.removeEventListener(
        "change",
        handleMotionPreferenceChange,
      );
    };
  }, []);

  return menuRef;
}
