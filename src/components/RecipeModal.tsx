/**
 * À La Carte's recipe preview.
 * Displays recipe information, estimated costs, ingredients, and recipe actions.
 */

"use client";

import {
  ActionIcon,
  Box,
  Button,
  Divider,
  Group,
  Modal,
  Popover,
  Stack,
  Text,
  Tooltip,
} from "@mantine/core";
import {
  IconBook2,
  IconBookmark,
  IconHeart,
  IconHeartBroken,
  IconHearts,
  IconX,
} from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import { cormorant } from "@/lib/fonts";
import type { RecipeCostEstimate } from "@/lib/pricing/types";
import { fetchExternalRecipe } from "@/lib/recipes/fetchExternalRecipe";
import { getRecipeDisplayTags } from "@/lib/recipes/getRecipeDisplayTags";
import type { ExternalRecipeDetails, RecipeSource } from "@/lib/recipes/types";
import { createClient } from "@/lib/supabase/client";

import { IngredientIllustration } from "./IngredientIllustration";
import RecipeCost from "./RecipeCost";

import classes from "./RecipeModal.module.css";

interface Ingredient {
  id: string;
  name: string;
  quantity: string | null;
  unit: string | null;
}

interface RecipeModalProps {
  opened: boolean;
  onClose: () => void;
  onExitTransitionEnd?: () => void;
  id: string;
  source: RecipeSource;
  title: string;
  image: string;
  cuisine: string | null;
  category?: string | null;
  cookTime: number | null;
  servings: number | null;
  dietaryTags: string[] | null;
  estimatedCost?: RecipeCostEstimate | null;
  onViewRecipe?: () => void;
}

type Reaction = "dislike" | "like" | "love" | null;

const supabase = createClient();

/**
 * Displays a recipe preview with its estimated costs, ingredients, and available actions.
 *
 * @param props - The recipe information and controls for the preview.
 * @returns The recipe preview.
 */
export default function RecipeModal({
  opened,
  onClose,
  onExitTransitionEnd,
  onViewRecipe,
  id,
  source,
  title,
  image,
  cuisine,
  category,
  cookTime,
  servings,
  dietaryTags,
  estimatedCost,
}: RecipeModalProps) {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [externalRecipe, setExternalRecipe] =
    useState<ExternalRecipeDetails | null>(null);
  const [ingredientsLoading, setIngredientsLoading] = useState(false);
  const [ingredientsError, setIngredientsError] = useState(false);
  const [reaction, setReaction] = useState<Reaction>(null);
  const [reactionOpened, setReactionOpened] = useState(false);
  const reactionCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadedExternalRecipe =
    source === "themealdb" && externalRecipe?.id === id ? externalRecipe : null;

  const recipeCuisine = loadedExternalRecipe?.cuisine ?? cuisine;

  const recipeCategory = loadedExternalRecipe?.category ?? category;

  const recipeServings = loadedExternalRecipe
    ? loadedExternalRecipe.servings
    : servings;

  const recipeDietaryTags = loadedExternalRecipe
    ? loadedExternalRecipe.dietary_tags
    : dietaryTags;

  const recipeEstimatedCost = loadedExternalRecipe
    ? loadedExternalRecipe.estimated_cost
    : estimatedCost;

  const recipeDisplayTags = getRecipeDisplayTags(
    recipeCategory,
    recipeDietaryTags,
  );

  /**
   * Keeps the recipe's dislike, like, and love options open.
   */
  function cancelReactionClose() {
    if (reactionCloseTimer.current) {
      clearTimeout(reactionCloseTimer.current);
      reactionCloseTimer.current = null;
    }
  }

  /**
   * Hides the recipe's dislike, like, and love options after a short delay.
   */
  function scheduleReactionClose() {
    cancelReactionClose();

    reactionCloseTimer.current = setTimeout(() => {
      setReactionOpened(false);
    }, 180);
  }

  useEffect(() => {
    return () => {
      if (reactionCloseTimer.current) {
        clearTimeout(reactionCloseTimer.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!opened) return;

    let cancelled = false;
    const controller = new AbortController();

    /**
     * Loads ingredients and available recipe information.
     */
    async function loadIngredients() {
      setIngredients([]);
      setExternalRecipe(null);
      setIngredientsLoading(true);
      setIngredientsError(false);

      try {
        if (source === "themealdb") {
          const recipe = await fetchExternalRecipe(id, controller.signal);

          if (cancelled) return;

          setExternalRecipe(recipe);

          setIngredients(
            recipe.recipe_ingredients.map((ingredient, index) => ({
              id: `${id}-${index}`,
              name: ingredient.name,
              quantity: ingredient.quantity,
              unit: null,
            })),
          );

          return;
        }

        const { data, error } = await supabase
          .from("recipe_ingredients")
          .select("id, name, quantity, unit")
          .eq("recipe_id", id);

        if (cancelled) return;

        if (error) {
          throw error;
        }

        setIngredients(data ?? []);
      } catch (error) {
        if (cancelled) return;

        console.error("Error loading ingredients:", error);
        setIngredientsError(true);
      } finally {
        if (!cancelled) {
          setIngredientsLoading(false);
        }
      }
    }

    void loadIngredients();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [opened, id, source]);

  /**
   * Updates how the user feels about the recipe and hides the reaction options.
   *
   * @param value - The selected dislike, like, or love option.
   */
  function selectReaction(value: Reaction) {
    setReaction(value);
    setReactionOpened(false);
  }

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      size="lg"
      centered
      withCloseButton={false}
      padding={0}
      radius="md"
      classNames={{ content: classes.modalContent, body: classes.modalBody }}
      transitionProps={{
        transition: "scale",
        duration: 250,
        timingFunction: "ease-out",
        onExited: onExitTransitionEnd,
      }}
      title={title}
      styles={{ header: { display: "none" } }}
    >
      <Box className={classes.hero}>
        {image && (
          <div
            className={classes.heroImage}
            style={{ backgroundImage: `url("${image}")` }}
          />
        )}

        <div className={classes.heroGradient} />

        <ActionIcon
          className={classes.closeButton}
          onClick={onClose}
          aria-label="Close recipe preview"
          variant="filled"
          radius="xl"
          size="lg"
        >
          <IconX size={20} />
        </ActionIcon>

        <div className={classes.heroContent}>
          <h2 className={`${cormorant.className} ${classes.recipeTitle}`}>
            {title}
          </h2>

          <Group gap="sm" align="center" wrap="wrap">
            <Button
              onClick={onViewRecipe}
              leftSection={<IconBook2 size={18} />}
              className={`${cormorant.className} ${classes.viewButton}`}
              radius="sm"
            >
              View Recipe
            </Button>

            <Tooltip label="Save to My Recipes — coming soon">
              <span>
                <ActionIcon
                  className={`${classes.heroAction} ${classes.saveAction}`}
                  aria-label="Save to My Recipes — coming soon"
                  radius="xl"
                  size="lg"
                  disabled
                >
                  <IconBookmark size={19} />
                </ActionIcon>
              </span>
            </Tooltip>

            <Popover
              opened={reactionOpened}
              onChange={setReactionOpened}
              position="top-start"
              offset={12}
              withArrow
              shadow="md"
              withinPortal
            >
              <Popover.Target>
                <Tooltip label="React to this recipe" disabled={reactionOpened}>
                  <ActionIcon
                    className={classes.heroAction}
                    radius="xl"
                    size="lg"
                    aria-label="React to this recipe"
                    aria-expanded={reactionOpened}
                    onMouseEnter={() => {
                      cancelReactionClose();
                      setReactionOpened(true);
                    }}
                    onMouseLeave={scheduleReactionClose}
                    onClick={() => {
                      cancelReactionClose();
                      setReactionOpened((value) => !value);
                    }}
                  >
                    {reaction === "dislike" ? (
                      <IconHeartBroken size={19} />
                    ) : reaction === "love" ? (
                      <IconHearts size={19} />
                    ) : (
                      <IconHeart size={19} />
                    )}
                  </ActionIcon>
                </Tooltip>
              </Popover.Target>

              <Popover.Dropdown
                className={classes.reactionDropdown}
                onMouseEnter={cancelReactionClose}
                onMouseLeave={scheduleReactionClose}
              >
                <Group gap="xs" wrap="nowrap">
                  <Tooltip label="Not for me">
                    <ActionIcon
                      className={classes.reactionOption}
                      aria-label="Not for me"
                      onClick={() => selectReaction("dislike")}
                    >
                      <IconHeartBroken size={20} />
                    </ActionIcon>
                  </Tooltip>

                  <Tooltip label="I like this">
                    <ActionIcon
                      className={classes.reactionOption}
                      aria-label="I like this"
                      onClick={() => selectReaction("like")}
                    >
                      <IconHeart size={20} />
                    </ActionIcon>
                  </Tooltip>

                  <Tooltip label="Love this">
                    <ActionIcon
                      className={classes.reactionOption}
                      aria-label="Love this"
                      onClick={() => selectReaction("love")}
                    >
                      <IconHearts size={20} />
                    </ActionIcon>
                  </Tooltip>
                </Group>
              </Popover.Dropdown>
            </Popover>
          </Group>
        </div>
      </Box>

      <Box className={classes.recipeDetails}>
        <Group gap="sm" wrap="wrap">
          {recipeCuisine && (
            <Text className={classes.recipeMetadata}>{recipeCuisine}</Text>
          )}

          {cookTime !== null && (
            <Text className={classes.recipeMetadata}>{cookTime} min</Text>
          )}

          {recipeServings !== null && (
            <Text className={classes.recipeMetadata}>
              {recipeServings} {recipeServings === 1 ? "serving" : "servings"}
            </Text>
          )}

          {(source !== "themealdb" ||
            loadedExternalRecipe ||
            ingredientsError) && (
            <RecipeCost estimate={recipeEstimatedCost} variant="compact" />
          )}

          {recipeDisplayTags.map((tag) => (
            <Text key={tag} className={classes.recipeMetadata}>
              {tag}
            </Text>
          ))}
        </Group>

        <Divider className={classes.divider} />

        <h2 className={`${cormorant.className} ${classes.ingredientsTitle}`}>
          Ingredients
        </h2>

        <Stack gap="md" mt="md">
          {ingredientsLoading ? (
            <Text className={classes.emptyIngredients}>
              Loading ingredients...
            </Text>
          ) : ingredientsError ? (
            <Text className={classes.emptyIngredients} role="alert">
              Unable to load ingredients. Please try again later.
            </Text>
          ) : ingredients.length > 0 ? (
            ingredients.map((ingredient) => (
              <Group
                key={ingredient.id}
                gap="md"
                wrap="nowrap"
                align="center"
                className={classes.ingredientRow}
              >
                <Box className={classes.ingredientIcon}>
                  <IngredientIllustration name={ingredient.name} />
                </Box>

                <Box>
                  <Text
                    className={`${cormorant.className} ${classes.ingredient}`}
                  >
                    {ingredient.name}
                  </Text>

                  <Text className={classes.ingredientQuantity}>
                    {[ingredient.quantity, ingredient.unit]
                      .filter(Boolean)
                      .join(" ")}
                  </Text>
                </Box>
              </Group>
            ))
          ) : (
            <Text className={classes.emptyIngredients}>
              No ingredients available.
            </Text>
          )}
        </Stack>

        {source === "themealdb" && (
          <Text
            size="sm"
            c="dimmed"
            ta="center"
            mt="xl"
            className={cormorant.className}
          >
            Recipe provided by{" "}
            <a
              href="https://www.themealdb.com/"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "inherit" }}
            >
              TheMealDB
            </a>
          </Text>
        )}
      </Box>
    </Modal>
  );
}
