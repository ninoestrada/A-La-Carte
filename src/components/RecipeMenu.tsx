/**
 * À La Carte's recipe menu.
 * Displays recipe sections, search results, and recipe previews.
 */

"use client";

import {
  ActionIcon,
  Box,
  Divider,
  Group,
  Stack,
  Text,
  Title,
  Tooltip,
} from "@mantine/core";
import {
  IconChevronDown,
  IconChevronUp,
  IconList,
  IconPhoto,
} from "@tabler/icons-react";
import { Cormorant_Garamond } from "next/font/google";
import { useState } from "react";
import type { ReactNode } from "react";

import { useHomepageAnimations } from "@/hooks/useHomepageAnimations";
import { useRecipePaginationAnimations } from "@/hooks/useRecipePaginationAnimations";
import { useRecipeSectionAnimations } from "@/hooks/useRecipeSectionAnimations";
import { useRecipeViewAnimations } from "@/hooks/useRecipeViewAnimations";
import { useSettledSearch } from "@/hooks/useSettledSearch";

import type { RecipeCostEstimate } from "@/lib/pricing/types";
import { getRecipeImage } from "@/lib/recipes/images";
import type { RecipeSummary } from "@/lib/recipes/types";

import AnimatedMenuTitle from "./AnimatedMenuTitle";
import Footer from "./Footer";
import FullRecipeModal from "./FullRecipeModal";
import RecipeCarousel from "./RecipeCarousel";
import RecipeModal from "./RecipeModal";

import classes from "./RecipeMenu.module.css";

type View = "menu" | "gallery";

interface RecipeSection {
  id: string;
  title: string;
  recipes: RecipeSummary[];
}

interface RecipeMenuProps {
  sections: RecipeSection[];
  globalView: View;
  viewOverrides: Record<string, View>;
  onGlobalViewChange: (view: View) => void;
  onSectionViewChange: (id: string, view: View) => void;
  navigation: ReactNode;
  searchQuery: string;
  searchResults: RecipeSummary[];
  searchLoading: boolean;
}

const RECIPES_PER_PAGE = 5;

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

/**
 * Formats the estimated recipe cost for the menu.
 *
 * @param estimate - The estimated recipe cost.
 * @returns The rounded cost or a dash if unavailable.
 */
function formatEstimatedCost(
  estimate: RecipeCostEstimate | null | undefined,
): string {
  if (estimate?.status !== "complete" || estimate.totalCost === null) {
    return "—";
  }

  const roundedCost = Math.round(estimate.totalCost);

  if (estimate.totalCost > 0 && roundedCost === 0) {
    return "<1";
  }

  return String(roundedCost);
}

/**
 * Displays recipes in menu or gallery view and shows matching search results.
 *
 * @param props - Recipes, view settings, and search results.
 * @returns The recipe menu.
 */
export default function RecipeMenu({
  sections,
  globalView,
  viewOverrides,
  onSectionViewChange,
  navigation,
  searchQuery,
  searchResults,
  searchLoading,
}: RecipeMenuProps) {
  const [sectionPages, setSectionPages] = useState<Record<string, number>>({});
  const [selectedRecipe, setSelectedRecipe] = useState<RecipeSummary | null>(
    null,
  );
  const [recipeView, setRecipeView] = useState<"closed" | "preview" | "full">(
    "closed",
  );

  const menuRef = useHomepageAnimations();

  const readySections = useRecipeSectionAnimations(
    menuRef,
    Boolean(searchQuery),
    sections.map((section) => section.id),
  );

  const animatePageChange = useRecipePaginationAnimations(
    menuRef,
    sectionPages,
    Boolean(searchQuery),
  );

  const animateViewChange = useRecipeViewAnimations(
    menuRef,
    Boolean(searchQuery),
  );

  const isSearchSettled = useSettledSearch(searchQuery);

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

  /**
   * Animates the recipes when changing pages within a section.
   *
   * @param sectionId - The recipe section ID.
   * @param currentPage - The page currently being displayed.
   * @param nextPage - The page to display.
   */
  function changePage(
    sectionId: string,
    currentPage: number,
    nextPage: number,
  ) {
    animatePageChange(sectionId, currentPage, nextPage, () => {
      setSectionPages((previous) => ({
        ...previous,
        [sectionId]: nextPage,
      }));
    });
  }

  /**
   * Animates the recipes when switching between menu and gallery views.
   *
   * @param sectionId - The recipe section ID.
   * @param currentView - The view currently being displayed.
   * @param nextView - The view to display.
   */
  function changeView(sectionId: string, currentView: View, nextView: View) {
    animateViewChange(sectionId, currentView, nextView, () => {
      onSectionViewChange(sectionId, nextView);
    });
  }

  return (
    <Box ref={menuRef} className={classes.menu}>
      <Stack gap="xl">
        {navigation}

        <Box ta="center">
          <AnimatedMenuTitle />

          <Text
            data-homepage-tagline
            className={`${cormorant.className} ${classes.menuTagline}`}
          >
            A collection of recipes
          </Text>

          <Text
            data-homepage-cost-note
            className={`${cormorant.className} ${classes.menuNote}`}
          >
            Estimated ingredient costs (USD)
          </Text>
        </Box>

        <Divider data-homepage-divider color="#c9b99d" />

        {searchQuery ? (
          <>
            {searchResults.length > 0 && (
              <RecipeCarousel
                title="Search Results"
                recipes={searchResults}
                staggerReveals={isSearchSettled}
              />
            )}

            {searchLoading ? (
              <Text
                ta="center"
                py="xl"
                className={cormorant.className}
                role="status"
              >
                Searching recipes...
              </Text>
            ) : searchResults.length === 0 ? (
              <Box ta="center" py="xl">
                <Title order={2} fw={400} className={cormorant.className}>
                  No recipes found
                </Title>

                <Text
                  size="sm"
                  c="dimmed"
                  mt="sm"
                  className={cormorant.className}
                >
                  No results for &quot;{searchQuery}&quot;. Try another recipe,
                  ingredient, or cuisine.
                </Text>
              </Box>
            ) : null}
          </>
        ) : (
          <>
            {sections.map((section) => {
              const sectionView = viewOverrides[section.id] ?? globalView;

              const totalPages = Math.ceil(
                section.recipes.length / RECIPES_PER_PAGE,
              );

              const currentPage = Math.min(
                sectionPages[section.id] ?? 0,
                Math.max(0, totalPages - 1),
              );

              const visibleRecipes = section.recipes.slice(
                currentPage * RECIPES_PER_PAGE,
                (currentPage + 1) * RECIPES_PER_PAGE,
              );

              return (
                <Box key={section.id} data-recipe-section={section.id}>
                  <Group
                    justify="space-between"
                    align="center"
                    mb="md"
                    className={classes.sectionHeader}
                  >
                    <Box w={72} />

                    <Title
                      data-recipe-section-heading
                      order={2}
                      fw={400}
                      ta="center"
                      className={`${cormorant.className} ${classes.sectionTitle}`}
                    >
                      {section.title}
                    </Title>

                    <Group
                      data-recipe-section-controls
                      gap={4}
                      w={72}
                      justify="flex-end"
                      wrap="nowrap"
                    >
                      <Tooltip
                        label={`${section.title}: Menu view`}
                        classNames={{ tooltip: classes.menuTooltip }}
                      >
                        <ActionIcon
                          size="sm"
                          variant="subtle"
                          color="dark"
                          className={classes.viewToggle}
                          aria-label={`${section.title}: Menu view`}
                          aria-pressed={sectionView === "menu"}
                          onClick={() =>
                            changeView(section.id, sectionView, "menu")
                          }
                        >
                          <IconList size={16} />
                        </ActionIcon>
                      </Tooltip>

                      <Tooltip
                        label={`${section.title}: Gallery view`}
                        classNames={{ tooltip: classes.menuTooltip }}
                      >
                        <ActionIcon
                          size="sm"
                          variant={
                            sectionView === "gallery" ? "light" : "subtle"
                          }
                          color="dark"
                          className={classes.viewToggle}
                          aria-label={`${section.title}: Gallery view`}
                          aria-pressed={sectionView === "gallery"}
                          onClick={() =>
                            changeView(section.id, sectionView, "gallery")
                          }
                        >
                          <IconPhoto size={16} />
                        </ActionIcon>
                      </Tooltip>
                    </Group>
                  </Group>

                  <Box key={sectionView} data-recipe-view={sectionView}>
                    {section.recipes.length === 0 ? (
                      <Text
                        ta="center"
                        size="sm"
                        c="dimmed"
                        className={cormorant.className}
                      >
                        No recipes in this section yet.
                      </Text>
                    ) : sectionView === "menu" ? (
                      <>
                        <Stack
                          gap={2}
                          className={classes.recipeList}
                          data-recipe-list
                        >
                          {visibleRecipes.map((recipe) => (
                            <button
                              key={`${recipe.source}:${recipe.id}`}
                              type="button"
                              className={classes.recipeRow}
                              data-recipe-row
                              onClick={() => openRecipe(recipe)}
                            >
                              <span
                                data-recipe-name
                                className={classes.recipeName}
                              >
                                {recipe.title}
                              </span>

                              <span data-recipe-price className={classes.price}>
                                {formatEstimatedCost(recipe.estimated_cost)}
                              </span>
                            </button>
                          ))}
                        </Stack>

                        {totalPages > 1 && (
                          <Group
                            justify="center"
                            gap="sm"
                            mt="md"
                            className={classes.paginationControls}
                          >
                            <Tooltip label="Previous five recipes">
                              <ActionIcon
                                variant="subtle"
                                color="dark"
                                size="lg"
                                disabled={currentPage === 0}
                                aria-label="Previous five recipes"
                                onClick={() =>
                                  changePage(
                                    section.id,
                                    currentPage,
                                    currentPage - 1,
                                  )
                                }
                              >
                                <IconChevronUp size={22} stroke={1.7} />
                              </ActionIcon>
                            </Tooltip>

                            <Text size="xs" c="dimmed">
                              {currentPage + 1} / {totalPages}
                            </Text>

                            <Tooltip label="Next five recipes">
                              <ActionIcon
                                variant="subtle"
                                color="dark"
                                size="lg"
                                disabled={currentPage === totalPages - 1}
                                aria-label="Next five recipes"
                                onClick={() =>
                                  changePage(
                                    section.id,
                                    currentPage,
                                    currentPage + 1,
                                  )
                                }
                              >
                                <IconChevronDown size={22} stroke={1.7} />
                              </ActionIcon>
                            </Tooltip>
                          </Group>
                        )}
                      </>
                    ) : (
                      <RecipeCarousel
                        title=""
                        recipes={section.recipes}
                        isSectionReady={readySections.has(section.id)}
                      />
                    )}
                  </Box>

                  <Divider
                    data-recipe-section-divider
                    color="#c9b99d"
                    mt="xl"
                  />
                </Box>
              );
            })}
          </>
        )}

        <Footer />
      </Stack>

      {selectedRecipe && (
        <>
          <RecipeModal
            key={`${selectedRecipe.source}:${selectedRecipe.id}`}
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
    </Box>
  );
}
