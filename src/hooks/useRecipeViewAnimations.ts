/**
 * Manages À La Carte's recipe view animations.
 * Animates transitions between menu and gallery views.
 */

import gsap from "gsap";
import { type RefObject, useLayoutEffect, useRef } from "react";

const VIEW_EXIT_DURATION = 0.16;
const VIEW_EXIT_DISTANCE = 6;
const VIEW_ENTER_DURATION = 0.28;
const VIEW_ENTER_DISTANCE = 8;
const VIEW_HEIGHT_DURATION = 0.32;
const VIEW_ROW_STAGGER = 0.04;

type View = "menu" | "gallery";

type ViewTransition = {
  nextView: View;
  container: HTMLElement;
  previousHeight: number;
  animation: gsap.core.Animation | null;
  targets: HTMLElement[];
  phase: "exiting" | "waiting" | "entering";
  updateView: () => void;
};

/**
 * Animates the current recipe view before switching layouts.
 *
 * @param container - The current recipe view container.
 * @param onComplete - Runs when the exit animation finishes.
 */
function animateOutgoingView(container: HTMLElement, onComplete: () => void) {
  return gsap.to(container, {
    opacity: 0,
    y: -VIEW_EXIT_DISTANCE,
    duration: VIEW_EXIT_DURATION,
    ease: "power2.in",
    onComplete,
  });
}

/**
 * Animates the new recipe view and its change in height.
 *
 * @param transition - The active view transition.
 * @param onComplete - Runs when the entrance animation finishes.
 */
function animateIncomingView(
  transition: ViewTransition,
  onComplete: () => void,
) {
  const { container, previousHeight } = transition;

  const nextHeight = container.getBoundingClientRect().height;

  const recipeRows = Array.from(
    container.querySelectorAll<HTMLElement>("[data-recipe-row]"),
  );

  const targets =
    container.dataset.recipeView === "menu" && recipeRows.length > 0
      ? recipeRows
      : [container];

  transition.targets = targets;

  const timeline = gsap.timeline({
    onComplete,
  });

  if (previousHeight !== nextHeight) {
    timeline.fromTo(
      container,
      {
        height: previousHeight,
      },
      {
        height: nextHeight,
        duration: VIEW_HEIGHT_DURATION,
        ease: "power2.inOut",
        clearProps: "height",
      },
      0,
    );
  }

  timeline.fromTo(
    targets,
    {
      opacity: 0,
      y: VIEW_ENTER_DISTANCE,
    },
    {
      opacity: 1,
      y: 0,
      duration: VIEW_ENTER_DURATION,
      stagger: VIEW_ROW_STAGGER,
      ease: "power2.out",
      clearProps: "opacity,transform",
    },
    0,
  );

  return timeline;
}

/**
 * Stops a view animation and removes its temporary styles.
 *
 * @param transition - The active view transition.
 */
function clearViewTransition(transition: ViewTransition) {
  transition.animation?.kill();

  gsap.set(transition.container, {
    clearProps: "height,opacity,transform",
  });

  const rowTargets = transition.targets.filter(
    (target) => target !== transition.container,
  );

  if (rowTargets.length > 0) {
    gsap.set(rowTargets, {
      clearProps: "opacity,transform",
    });
  }
}

/**
 * Finds the recipe view container for a section.
 *
 * @param menu - The recipe menu.
 * @param sectionId - The section's unique identifier.
 */
function findRecipeView(menu: HTMLElement, sectionId: string) {
  const section = menu.querySelector<HTMLElement>(
    `[data-recipe-section="${CSS.escape(sectionId)}"]`,
  );

  return section?.querySelector<HTMLElement>("[data-recipe-view]") ?? null;
}

/**
 * Manages animations when switching between menu and gallery views.
 *
 * @param menuRef - The recipe menu reference.
 * @param isSearching - Whether the user is searching for recipes.
 * @returns A function for animating recipe view changes.
 */
export function useRecipeViewAnimations(
  menuRef: RefObject<HTMLDivElement | null>,
  isSearching: boolean,
) {
  const transitions = useRef(new Map<string, ViewTransition>());

  useLayoutEffect(() => {
    const menu = menuRef.current;

    transitions.current.forEach((transition, sectionId) => {
      const container = menu ? findRecipeView(menu, sectionId) : null;

      if (isSearching || !container) {
        clearViewTransition(transition);
        transitions.current.delete(sectionId);
        return;
      }

      if (
        transition.phase === "waiting" &&
        container.dataset.recipeView === transition.nextView
      ) {
        clearViewTransition(transition);

        transition.container = container;
        transition.phase = "entering";
        transition.targets = [];

        transition.animation = animateIncomingView(transition, () => {
          if (transitions.current.get(sectionId) === transition) {
            transitions.current.delete(sectionId);
          }
        });

        return;
      }

      if (container !== transition.container) {
        clearViewTransition(transition);
        transitions.current.delete(sectionId);
        return;
      }

      if (
        transition.phase === "entering" &&
        transition.targets.some((target) => !container.contains(target))
      ) {
        clearViewTransition(transition);
        transitions.current.delete(sectionId);
      }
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
        clearViewTransition(transition);

        if (transition.phase === "exiting") {
          transition.updateView();
        }
      });

      activeTransitions.clear();
    }

    motionPreference.addEventListener("change", handleMotionPreferenceChange);

    return () => {
      activeTransitions.forEach(clearViewTransition);
      activeTransitions.clear();

      motionPreference.removeEventListener(
        "change",
        handleMotionPreferenceChange,
      );
    };
  }, []);

  /**
   * Animates the current view before displaying the selected view.
   *
   * @param sectionId - The section's unique identifier.
   * @param currentView - The view currently being displayed.
   * @param nextView - The view to display.
   * @param updateView - Updates the section's current view.
   */
  function animateViewChange(
    sectionId: string,
    currentView: View,
    nextView: View,
    updateView: () => void,
  ) {
    const existingTransition = transitions.current.get(sectionId);

    if (existingTransition) {
      if (existingTransition.nextView === nextView) {
        return;
      }

      clearViewTransition(existingTransition);
      transitions.current.delete(sectionId);

      if (existingTransition.phase === "waiting") {
        updateView();
        return;
      }
    }

    if (currentView === nextView) {
      return;
    }

    const menu = menuRef.current;
    const container = menu ? findRecipeView(menu, sectionId) : null;

    const motionPreference = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );

    if (!container || isSearching || motionPreference.matches) {
      updateView();
      return;
    }

    const transition: ViewTransition = {
      nextView,
      container,
      previousHeight: container.getBoundingClientRect().height,
      animation: null,
      targets: [],
      phase: "exiting",
      updateView,
    };

    transitions.current.set(sectionId, transition);

    transition.animation = animateOutgoingView(container, () => {
      if (transitions.current.get(sectionId) !== transition) {
        return;
      }

      transition.phase = "waiting";
      transition.animation = null;

      updateView();
    });
  }

  return animateViewChange;
}
