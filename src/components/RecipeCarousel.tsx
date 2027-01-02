/**
 * À La Carte's recipe carousel.
 * Displays recipe cards and allows users to open recipe previews and full recipes.
 */

"use client";

import { Carousel } from "@mantine/carousel";
import "@mantine/carousel/styles.layer.css";
import { Title } from "@mantine/core";
import type { EmblaCarouselType } from "embla-carousel";
import { useEffect, useRef, useState } from "react";

import { getRecipeImage } from "@/lib/recipes/images";
import type { RecipeSummary } from "@/lib/recipes/types";

import FullRecipeModal from "./FullRecipeModal";
import RecipeCard from "./RecipeCard";
import RecipeModal from "./RecipeModal";
import classes from "./RecipeCarousel.module.css";

const INITIAL_REVEAL_STAGGER = 150;
const HORIZONTAL_REVEAL_STAGGER = 80;

interface RecipeCarouselProps {
  title: string;
  recipes: RecipeSummary[];
  isSectionReady?: boolean;
  staggerReveals?: boolean;
}

/**
 * Displays recipes in a scrollable carousel.
 * Reveals recipe cards when their section is ready and they enter view.
 *
 * @param props - The carousel title, recipes, and reveal settings.
 * @returns The recipe carousel.
 */
export default function RecipeCarousel({
  title,
  recipes,
  isSectionReady = true,
  staggerReveals = true,
}: RecipeCarouselProps) {
  const [selectedRecipe, setSelectedRecipe] = useState<RecipeSummary | null>(
    null,
  );
  const [recipeView, setRecipeView] = useState<"closed" | "preview" | "full">(
    "closed",
  );
  const [embla, setEmbla] = useState<EmblaCarouselType | null>(null);
  const [revealedRecipes, setRevealedRecipes] = useState<Set<string>>(
    () => new Set(),
  );

  const revealedRecipeKeys = useRef(new Set<string>());
  const hasStartedReveal = useRef(false);

  useEffect(() => {
    if (!embla || !isSectionReady) {
      return;
    }

    const motionPreference = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );

    const scheduledRecipes = new Map<string, ReturnType<typeof setTimeout>>();

    function revealRecipe(recipeKey: string) {
      revealedRecipeKeys.current.add(recipeKey);

      setRevealedRecipes((previous) => {
        if (previous.has(recipeKey)) {
          return previous;
        }

        return new Set([...previous, recipeKey]);
      });
    }

    function revealVisibleRecipes() {
      if (!embla) {
        return;
      }

      const visibleSlides = embla.slidesInView();

      const stagger = hasStartedReveal.current
        ? HORIZONTAL_REVEAL_STAGGER
        : INITIAL_REVEAL_STAGGER;

      let revealIndex = 0;

      [...visibleSlides]
        .sort((first, second) => first - second)
        .forEach((slideIndex) => {
          const recipe = recipes[slideIndex];

          if (!recipe) {
            return;
          }

          const recipeKey = `${recipe.source}:${recipe.id}`;

          if (
            revealedRecipeKeys.current.has(recipeKey) ||
            scheduledRecipes.has(recipeKey)
          ) {
            return;
          }

          if (motionPreference.matches || !staggerReveals) {
            revealRecipe(recipeKey);
            return;
          }

          const timeout = setTimeout(() => {
            scheduledRecipes.delete(recipeKey);
            revealRecipe(recipeKey);
          }, revealIndex * stagger);

          scheduledRecipes.set(recipeKey, timeout);
          revealIndex += 1;
        });

      if (visibleSlides.length > 0) {
        hasStartedReveal.current = true;
      }
    }

    function handleMotionPreferenceChange() {
      if (motionPreference.matches) {
        scheduledRecipes.forEach((timeout, recipeKey) => {
          clearTimeout(timeout);
          revealRecipe(recipeKey);
        });

        scheduledRecipes.clear();
        revealVisibleRecipes();
      }
    }

    embla.on("slidesInView", revealVisibleRecipes);
    embla.on("reInit", revealVisibleRecipes);

    motionPreference.addEventListener("change", handleMotionPreferenceChange);

    revealVisibleRecipes();

    return () => {
      embla.off("slidesInView", revealVisibleRecipes);
      embla.off("reInit", revealVisibleRecipes);

      motionPreference.removeEventListener(
        "change",
        handleMotionPreferenceChange,
      );

      scheduledRecipes.forEach((timeout) => {
        clearTimeout(timeout);
      });
    };
  }, [embla, isSectionReady, recipes, staggerReveals]);

  /**
   * Opens the selected recipe preview.
   *
   * @param recipe - The selected recipe.
   */
  function openRecipe(recipe: RecipeSummary) {
    setSelectedRecipe(recipe);
    setRecipeView("preview");
  }

  /**
   * Closes the selected recipe.
   */
  function closeRecipe() {
    setRecipeView("closed");
  }

  /**
   * Opens the full recipe.
   */
  function viewFullRecipe() {
    setRecipeView("full");
  }

  return (
    <section data-recipe-carousel>
      {title && <Title order={2}>{title}</Title>}

      <Carousel
        className={classes.carousel}
        getEmblaApi={setEmbla}
        slideSize="min(270px, 100%)"
        slideGap="md"
        withControls={recipes.length > 1}
        emblaOptions={{
          align: "start",
          containScroll: "trimSnaps",
          duration: 30,
          dragFree: false,
          inViewThreshold: 0.15,
        }}
      >
        {recipes.map((recipe) => (
          <Carousel.Slide
            key={`${recipe.source}:${recipe.id}`}
            data-recipe-slide
          >
            <RecipeCard
              id={recipe.id}
              image={getRecipeImage(recipe)}
              title={recipe.title}
              shouldReveal={revealedRecipes.has(
                `${recipe.source}:${recipe.id}`,
              )}
              onOpen={() => openRecipe(recipe)}
            />
          </Carousel.Slide>
        ))}
      </Carousel>

      {selectedRecipe && (
        <>
          <RecipeModal
            key={`preview:${selectedRecipe.source}:${selectedRecipe.id}`}
            opened={recipeView === "preview"}
            onClose={closeRecipe}
            onViewRecipe={viewFullRecipe}
            id={selectedRecipe.id}
            source={selectedRecipe.source}
            title={selectedRecipe.title}
            image={getRecipeImage(selectedRecipe)}
            cuisine={selectedRecipe.cuisine}
            category={selectedRecipe.category}
            cookTime={selectedRecipe.cook_time_minutes}
            servings={selectedRecipe.servings}
            dietaryTags={selectedRecipe.dietary_tags}
            estimatedCost={selectedRecipe.estimated_cost}
          />

          <FullRecipeModal
            key={`full:${selectedRecipe.source}:${selectedRecipe.id}`}
            opened={recipeView === "full"}
            onClose={closeRecipe}
            id={selectedRecipe.id}
            source={selectedRecipe.source}
            title={selectedRecipe.title}
            image={getRecipeImage(selectedRecipe)}
            cuisine={selectedRecipe.cuisine}
            category={selectedRecipe.category}
            cookTime={selectedRecipe.cook_time_minutes}
            servings={selectedRecipe.servings}
            dietaryTags={selectedRecipe.dietary_tags}
            estimatedCost={selectedRecipe.estimated_cost}
          />
        </>
      )}
    </section>
  );
}
