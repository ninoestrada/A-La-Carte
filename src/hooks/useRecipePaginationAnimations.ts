/**
 * À La Carte's recipe pagination animations.
 * Animates recipes when moving between pages within a section.
 */

"use client";

import gsap from "gsap";
import { type RefObject, useLayoutEffect, useRef } from "react";

const PAGE_EXIT_DURATION = 0.14;
const PAGE_ENTER_DURATION = 0.28;
const PAGE_ENTER_DISTANCE = 8;
const PAGE_ENTER_STAGGER = 0.04;

type PageDirection = "next" | "previous";

type PageTransition = {
  direction: PageDirection;
  nextPage: number;
  recipeList: HTMLElement;
  animation: gsap.core.Tween | null;
  phase: "exiting" | "waiting" | "entering";
  updatePage: () => void;
};

/**
 * Reveals the recipes on the new page.
 *
 * @param recipeList - The new list of recipes.
 * @param direction - Whether the user is moving to the next or previous page.
 * @param onComplete - Runs after the recipes finish appearing.
 * @returns The entrance animation.
 */
function animateIncomingRecipes(
  recipeList: HTMLElement,
  direction: PageDirection,
  onComplete: () => void,
) {
  const recipeRows =
    recipeList.querySelectorAll<HTMLElement>("[data-recipe-row]");

  gsap.set(recipeList, { clearProps: "opacity" });

  return gsap.fromTo(
    recipeRows,
    {
      opacity: 0,
      y: direction === "next" ? PAGE_ENTER_DISTANCE : -PAGE_ENTER_DISTANCE,
    },
    {
      opacity: 1,
      y: 0,
      duration: PAGE_ENTER_DURATION,
      stagger: PAGE_ENTER_STAGGER,
      ease: "power2.out",
      clearProps: "opacity,transform",
      onComplete,
    },
  );
}

/**
 * Fades out the recipes on the current page.
 *
 * @param recipeList - The current list of recipes.
 * @param onComplete - Changes the page after the recipes fade out.
 * @returns The fade-out animation.
 */
function animateOutgoingRecipes(
  recipeList: HTMLElement,
  onComplete: () => void,
) {
  return gsap.to(recipeList, {
    opacity: 0,
    duration: PAGE_EXIT_DURATION,
    ease: "power1.in",
    onComplete,
  });
}

/**
 * Stops a page animation and makes the recipes visible again.
 *
 * @param transition - The page change being animated.
 */
function clearPageTransition(transition: PageTransition) {
  transition.animation?.kill();

  const recipeRows =
    transition.recipeList.querySelectorAll<HTMLElement>("[data-recipe-row]");

  gsap.set(transition.recipeList, {
    clearProps: "opacity",
  });

  gsap.set(recipeRows, {
    clearProps: "opacity,transform",
  });
}

/**
 * Finds the recipe list within a section.
 *
 * @param menu - The recipe menu.
 * @param sectionId - The section's unique identifier.
 * @returns The recipe list, if found.
 */
function findRecipeList(menu: HTMLElement, sectionId: string) {
  const sections = menu.querySelectorAll<HTMLElement>("[data-recipe-section]");

  const section = Array.from(sections).find(
    (section) => section.dataset.recipeSection === sectionId,
  );

  return section?.querySelector<HTMLElement>("[data-recipe-list]") ?? null;
}

/**
 * Animates page changes within individual recipe sections.
 *
 * @param menuRef - A reference to the recipe menu.
 * @param sectionPages - The current page of each section.
 * @param isSearching - Whether the user is searching for recipes.
 * @returns A function that animates a page change.
 */
export function useRecipePaginationAnimations(
  menuRef: RefObject<HTMLDivElement | null>,
  sectionPages: Record<string, number>,
  isSearching: boolean,
) {
  const transitions = useRef(new Map<string, PageTransition>());

  useLayoutEffect(() => {
    const menu = menuRef.current;

    transitions.current.forEach((transition, sectionId) => {
      const recipeList = menu ? findRecipeList(menu, sectionId) : null;

      if (isSearching || recipeList !== transition.recipeList) {
        clearPageTransition(transition);
        transitions.current.delete(sectionId);
        return;
      }

      if (
        transition.phase !== "waiting" ||
        sectionPages[sectionId] !== transition.nextPage
      ) {
        return;
      }

      transition.phase = "entering";

      transition.animation = animateIncomingRecipes(
        transition.recipeList,
        transition.direction,
        () => {
          if (transitions.current.get(sectionId) === transition) {
            transitions.current.delete(sectionId);
          }
        },
      );
    });
  });

  useLayoutEffect(() => {
    const activeTransitions = transitions.current;
    const motionPreference = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );

    function handleMotionPreferenceChange(event: MediaQueryListEvent) {
      if (!event.matches) {
        return;
      }

      activeTransitions.forEach((transition) => {
        clearPageTransition(transition);

        if (transition.phase === "exiting") {
          transition.updatePage();
        }
      });

      activeTransitions.clear();
    }

    motionPreference.addEventListener("change", handleMotionPreferenceChange);

    return () => {
      activeTransitions.forEach(clearPageTransition);
      activeTransitions.clear();

      motionPreference.removeEventListener(
        "change",
        handleMotionPreferenceChange,
      );
    };
  }, []);

  /**
   * Animates the current recipes before displaying the new page.
   *
   * @param sectionId - The section's unique identifier.
   * @param currentPage - The page currently being displayed.
   * @param nextPage - The page to display.
   * @param updatePage - Updates the section's current page.
   */
  function animatePageChange(
    sectionId: string,
    currentPage: number,
    nextPage: number,
    updatePage: () => void,
  ) {
    const existingTransition = transitions.current.get(sectionId);

    if (existingTransition) {
      if (
        existingTransition.phase !== "entering" &&
        existingTransition.nextPage === nextPage
      ) {
        return;
      }

      clearPageTransition(existingTransition);
      transitions.current.delete(sectionId);
    }

    if (currentPage === nextPage) {
      return;
    }

    const menu = menuRef.current;
    const recipeList = menu ? findRecipeList(menu, sectionId) : null;

    const motionPreference = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );

    if (!recipeList || isSearching || motionPreference.matches) {
      updatePage();
      return;
    }

    const transition: PageTransition = {
      direction: nextPage > currentPage ? "next" : "previous",
      nextPage,
      recipeList,
      animation: null,
      phase: "exiting",
      updatePage,
    };

    transitions.current.set(sectionId, transition);

    transition.animation = animateOutgoingRecipes(recipeList, () => {
      if (transitions.current.get(sectionId) !== transition) {
        return;
      }

      transition.phase = "waiting";
      transition.animation = null;

      updatePage();
    });
  }

  return animatePageChange;
}
