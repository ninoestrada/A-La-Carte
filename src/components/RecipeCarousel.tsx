/**
 * À La Carte's recipe carousel.
 * Displays recipe cards and allows users to open recipe previews and full recipes.
 */

"use client";

import { Carousel } from "@mantine/carousel";
import "@mantine/carousel/styles.layer.css";
import { Title } from "@mantine/core";
import { useState } from "react";

import { getRecipeImage } from "@/lib/recipes/images";
import type { RecipeSummary } from "@/lib/recipes/types";

import FullRecipeModal from "./FullRecipeModal";
import RecipeCard from "./RecipeCard";
import RecipeModal from "./RecipeModal";
import classes from "./RecipeCarousel.module.css";

interface RecipeCarouselProps {
  title: string;
  recipes: RecipeSummary[];
}

/**
 * Displays recipes in a scrollable carousel.
 *
 * @param props - The carousel title and recipes.
 * @returns The recipe carousel.
 */
export default function RecipeCarousel({
  title,
  recipes,
}: RecipeCarouselProps) {
  const [selectedRecipe, setSelectedRecipe] = useState<RecipeSummary | null>(
    null,
  );
  const [recipeView, setRecipeView] = useState<"closed" | "preview" | "full">(
    "closed",
  );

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
    <section>
      {title && <Title order={2}>{title}</Title>}

      <Carousel
        className={classes.carousel}
        slideSize="min(270px, 100%)"
        slideGap="md"
        withControls={recipes.length > 1}
        emblaOptions={{
          align: "start",
          containScroll: "trimSnaps",
          duration: 30,
          dragFree: false,
        }}
      >
        {recipes.map((recipe) => (
          <Carousel.Slide key={`${recipe.source}:${recipe.id}`}>
            <RecipeCard
              id={recipe.id}
              image={getRecipeImage(recipe)}
              title={recipe.title}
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
