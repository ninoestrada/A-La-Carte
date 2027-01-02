/**
 * À La Carte's recipe section animations.
 * Reveals recipe sections when the homepage loads and as users scroll.
 */

"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { type RefObject, useLayoutEffect, useRef, useState } from "react";

import { HOMEPAGE_SECTION_REVEAL_START } from "./useHomepageAnimations";

gsap.registerPlugin(ScrollTrigger);

const SECTION_REVEAL_START = "top 95%";

const HEADING_REVEAL_DURATION = 0.6;
const HEADING_REVEAL_DISTANCE = 22;

const CONTROLS_REVEAL_START = 0.1;
const CONTROLS_REVEAL_DURATION = 0.4;
const CONTROLS_REVEAL_DISTANCE = 8;

const RECIPE_REVEAL_START = 0.18;
const RECIPE_REVEAL_DURATION = 0.55;
const RECIPE_REVEAL_DISTANCE = 18;
const RECIPE_REVEAL_STAGGER = 0.1;

const DIVIDER_REVEAL_DURATION = 0.6;

/**
 * Creates the reveal animation for a recipe section.
 * Animates the heading, view controls, recipe names, prices,
 * and section divider.
 *
 * @param section - The recipe section being revealed.
 * @returns The section's animation timeline.
 */
function createSectionReveal(section: HTMLElement) {
  const heading = section.querySelector<HTMLElement>(
    "[data-recipe-section-heading]",
  );

  const controls = section.querySelector<HTMLElement>(
    "[data-recipe-section-controls]",
  );

  const recipeNames =
    section.querySelectorAll<HTMLElement>("[data-recipe-name]");

  const recipePrices = section.querySelectorAll<HTMLElement>(
    "[data-recipe-price]",
  );

  const divider = section.querySelector<HTMLElement>(
    "[data-recipe-section-divider]",
  );

  const timeline = gsap.timeline({
    paused: true,
    defaults: {
      ease: "power3.out",
    },
  });

  if (heading) {
    timeline.fromTo(
      heading,
      {
        clipPath: "inset(100% -10% 0% -10%)",
        y: HEADING_REVEAL_DISTANCE,
      },
      {
        clipPath: "inset(-20% -10% -20% -10%)",
        y: 0,
        duration: HEADING_REVEAL_DURATION,
        clearProps: "clipPath,transform",
      },
      0,
    );
  }

  if (controls) {
    timeline.fromTo(
      controls,
      {
        autoAlpha: 0,
        y: CONTROLS_REVEAL_DISTANCE,
      },
      {
        autoAlpha: 1,
        y: 0,
        duration: CONTROLS_REVEAL_DURATION,
        clearProps: "opacity,visibility,transform",
      },
      CONTROLS_REVEAL_START,
    );
  }

  const recipeTextGroups = [recipeNames, recipePrices];

  recipeTextGroups.forEach((elements) => {
    if (elements.length === 0) {
      return;
    }

    timeline.fromTo(
      elements,
      {
        clipPath: "inset(100% -10% 0% -10%)",
        y: RECIPE_REVEAL_DISTANCE,
      },
      {
        clipPath: "inset(-20% -10% -20% -10%)",
        y: 0,
        duration: RECIPE_REVEAL_DURATION,
        stagger: RECIPE_REVEAL_STAGGER,
        clearProps: "clipPath,transform",
      },
      RECIPE_REVEAL_START,
    );
  });

  if (divider) {
    timeline.from(
      divider,
      {
        scaleX: 0,
        transformOrigin: "50% 50%",
        duration: DIVIDER_REVEAL_DURATION,
        clearProps: "transform,transformOrigin",
      },
      Math.max(0, timeline.duration() - 0.2),
    );
  }

  return timeline;
}

/**
 * Reveals recipe sections as they enter the viewport.
 * Coordinates initially visible sections with the homepage entrance
 * and prevents previously revealed sections from replaying.
 *
 * @param menuRef - The recipe menu container ref.
 * @param isSearching - Whether recipe search is active.
 * @param sectionIds - The IDs of the current recipe sections.
 * @returns The sections ready to reveal their recipes.
 */
export function useRecipeSectionAnimations(
  menuRef: RefObject<HTMLDivElement | null>,
  isSearching: boolean,
  sectionIds: string[],
) {
  const revealedSections = useRef(new Set<string>());
  const hasRegisteredSections = useRef(false);

  const [readySections, setReadySections] = useState<Set<string>>(
    () => new Set(),
  );
  const sectionIdsKey = JSON.stringify(sectionIds);

  useLayoutEffect(() => {
    const menu = menuRef.current;

    if (!menu) {
      return;
    }

    if (isSearching) {
      hasRegisteredSections.current = true;
      return;
    }

    const motionPreference = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );

    const sections = menu.querySelectorAll<HTMLElement>(
      "[data-recipe-section]",
    );

    const isInitialRegistration = !hasRegisteredSections.current;

    /**
     * Marks a section as ready to reveal its recipes.
     *
     * @param sectionId - The section's unique identifier.
     */
    function markSectionReady(sectionId: string) {
      setReadySections((previous) => {
        if (previous.has(sectionId)) {
          return previous;
        }

        return new Set([...previous, sectionId]);
      });
    }

    /**
     * Makes all recipe sections ready without playing animations.
     */
    function revealAllSections() {
      sections.forEach((section) => {
        const sectionId = section.dataset.recipeSection;

        if (sectionId) {
          revealedSections.current.add(sectionId);
          markSectionReady(sectionId);
        }
      });
    }

    if (motionPreference.matches) {
      hasRegisteredSections.current = true;
      revealAllSections();
      return;
    }

    const context = gsap.context(() => {
      const initialScrollPosition = window.scrollY;

      sections.forEach((section) => {
        const sectionId = section.dataset.recipeSection;

        if (!sectionId) {
          return;
        }

        if (revealedSections.current.has(sectionId)) {
          markSectionReady(sectionId);
          return;
        }

        const timeline = createSectionReveal(section);

        timeline.call(
          () => markSectionReady(sectionId),
          [],
          RECIPE_REVEAL_START,
        );

        const sectionBounds = section.getBoundingClientRect();

        const isInitiallyVisible =
          isInitialRegistration &&
          initialScrollPosition === 0 &&
          sectionBounds.top < window.innerHeight &&
          sectionBounds.bottom > 0;

        if (isInitiallyVisible) {
          const delayedReveal = gsap.delayedCall(
            HOMEPAGE_SECTION_REVEAL_START,
            () => {
              revealedSections.current.add(sectionId);
              timeline.play();
            },
          );

          ScrollTrigger.create({
            trigger: section,
            start: "bottom top",
            once: true,
            onEnter: () => {
              delayedReveal.kill();
              revealedSections.current.add(sectionId);
              timeline.progress(1).pause();
              markSectionReady(sectionId);
            },
          });

          return;
        }

        ScrollTrigger.create({
          trigger: section,
          start: SECTION_REVEAL_START,
          once: true,
          onEnter: () => {
            revealedSections.current.add(sectionId);
            timeline.play();
          },
        });
      });
    }, menu);

    const handleMotionPreferenceChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        context.revert();
        revealAllSections();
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
  }, [isSearching, menuRef, sectionIdsKey]);

  return readySections;
}
