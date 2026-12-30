/**
 * À La Carte's full recipe view.
 * Displays recipe information, estimated costs, ingredients, cooking instructions, and videos.
 */

"use client";

import {
  AspectRatio,
  Box,
  Divider,
  Group,
  Loader,
  Modal,
  Stack,
  Text,
} from "@mantine/core";
import { IconArrowLeft, IconX } from "@tabler/icons-react";
import { useEffect, useState } from "react";

import { cormorant, greatVibes } from "@/lib/fonts";
import type { RecipeCostEstimate } from "@/lib/pricing/types";
import { fetchExternalRecipe } from "@/lib/recipes/fetchExternalRecipe";
import { formatRecipeInstructions } from "@/lib/recipes/formatRecipeInstructions";
import { getRecipeDisplayTags } from "@/lib/recipes/getRecipeDisplayTags";
import type { RecipeSource } from "@/lib/recipes/types";
import { createClient } from "@/lib/supabase/client";

import Footer from "./Footer";
import { IngredientIllustration } from "./IngredientIllustration";
import RecipeCost from "./RecipeCost";

import classes from "./FullRecipeModal.module.css";

interface Ingredient {
  id: string;
  name: string;
  quantity: string | null;
  unit: string | null;
}

interface Instruction {
  id: string;
  step_number: number;
  instruction: string;
}

interface FullRecipeModalProps {
  opened: boolean;
  onClose: () => void;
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
}

interface RecipeDetails {
  id: string;
  source: RecipeSource;
  ingredients: Ingredient[];
  instructions: Instruction[];
  cuisine?: string | null;
  category?: string | null;
  servings?: number | null;
  dietaryTags?: string[] | null;
  estimatedCost?: RecipeCostEstimate | null;
  videoUrl?: string | null;
  loadError: boolean;
}

const supabase = createClient();

/**
 * Prepares a YouTube video to play within the recipe.
 *
 * @param videoUrl - The original YouTube video link.
 * @returns The video player link or null if unavailable.
 */
function getYouTubeEmbedUrl(
  videoUrl: string | null | undefined,
): string | null {
  if (!videoUrl) {
    return null;
  }

  try {
    const url = new URL(videoUrl);
    let videoId: string | null = null;

    if (
      url.hostname === "www.youtube.com" ||
      url.hostname === "youtube.com" ||
      url.hostname === "m.youtube.com"
    ) {
      videoId = url.searchParams.get("v");
    } else if (url.hostname === "youtu.be") {
      videoId = url.pathname.slice(1);
    }

    if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      return null;
    }

    return `https://www.youtube-nocookie.com/embed/${videoId}`;
  } catch {
    return null;
  }
}

/**
 * Displays a recipe with its estimated costs, ingredients, cooking instructions, and video.
 *
 * @param props - The recipe information and controls for the full recipe view.
 * @returns The full recipe view.
 */
export default function FullRecipeModal({
  opened,
  onClose,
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
}: FullRecipeModalProps) {
  const [details, setDetails] = useState<RecipeDetails | null>(null);

  const loading = details?.id !== id || details?.source !== source;
  const loadError = !loading && details.loadError;
  const ingredients = !loading ? details.ingredients : [];
  const instructions = !loading ? details.instructions : [];

  const recipeCuisine =
    !loading && !loadError ? (details.cuisine ?? cuisine) : cuisine;

  const recipeCategory =
    !loading && !loadError ? (details.category ?? category) : category;

  const recipeServings =
    source === "themealdb" && !loading && !loadError
      ? (details.servings ?? null)
      : servings;

  const recipeDietaryTags =
    !loading && !loadError && details.dietaryTags !== undefined
      ? details.dietaryTags
      : dietaryTags;

  const recipeEstimatedCost =
    source === "themealdb" && !loading && !loadError
      ? details.estimatedCost
      : estimatedCost;

  const videoUrl = !loading && !loadError ? details.videoUrl : null;

  const videoEmbedUrl = getYouTubeEmbedUrl(videoUrl);

  const recipeDisplayTags = getRecipeDisplayTags(
    recipeCategory,
    recipeDietaryTags,
  );

  useEffect(() => {
    if (!opened) return;

    let cancelled = false;
    const controller = new AbortController();

    /**
     * Loads recipe information, estimated costs, ingredients, cooking instructions, and videos.
     */
    async function loadRecipe() {
      try {
        if (source === "themealdb") {
          const recipe = await fetchExternalRecipe(id, controller.signal);

          if (cancelled) return;

          setDetails({
            id,
            source,
            ingredients: recipe.recipe_ingredients.map((ingredient, index) => ({
              id: `${id}-${index}`,
              name: ingredient.name,
              quantity: ingredient.quantity,
              unit: null,
            })),
            instructions: formatRecipeInstructions(recipe.instructions).map(
              (instruction, index) => ({
                id: `${id}-step-${index + 1}`,
                step_number: index + 1,
                instruction,
              }),
            ),
            cuisine: recipe.cuisine,
            category: recipe.category,
            servings: recipe.servings,
            dietaryTags: recipe.dietary_tags,
            estimatedCost: recipe.estimated_cost,
            videoUrl: recipe.video_url,
            loadError: false,
          });

          return;
        }

        const [ingredientsResult, instructionsResult] = await Promise.all([
          supabase
            .from("recipe_ingredients")
            .select("id, name, quantity, unit")
            .eq("recipe_id", id),

          supabase
            .from("recipe_instructions")
            .select("id, step_number, instruction")
            .eq("recipe_id", id)
            .order("step_number", { ascending: true }),
        ]);

        if (cancelled) return;

        if (ingredientsResult.error || instructionsResult.error) {
          throw ingredientsResult.error ?? instructionsResult.error;
        }

        setDetails({
          id,
          source,
          ingredients: ingredientsResult.data ?? [],
          instructions: instructionsResult.data ?? [],
          loadError: false,
        });
      } catch (error) {
        if (cancelled) return;

        console.error("Error loading recipe:", error);

        setDetails({
          id,
          source,
          ingredients: [],
          instructions: [],
          loadError: true,
        });
      }
    }

    void loadRecipe();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [opened, id, source]);

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      size="100%"
      centered
      withCloseButton={false}
      padding={0}
      radius={0}
      scrollAreaComponent={undefined}
      classNames={{
        overlay: classes.overlay,
        content: classes.modalContent,
        body: classes.modalBody,
        inner: classes.modalInner,
      }}
      transitionProps={{
        transition: "pop",
        duration: 450,
        timingFunction: "ease",
      }}
      title={title}
      styles={{ header: { display: "none" } }}
    >
      <main className={classes.recipePaper}>
        <div className={classes.topBar}>
          <button
            type="button"
            className={`${cormorant.className} ${classes.backLink}`}
            onClick={onClose}
          >
            <IconArrowLeft size={18} stroke={1.6} />
            Back to Menu
          </button>

          <button
            type="button"
            className={classes.closeButton}
            onClick={onClose}
            aria-label="Close full recipe"
          >
            <IconX size={20} stroke={1.6} />
          </button>
        </div>

        <Stack gap="lg">
          <Box className={classes.header}>
            <Text className={`${greatVibes.className} ${classes.menuTitle}`}>
              À La Carte
            </Text>

            <h1 className={`${cormorant.className} ${classes.recipeTitle}`}>
              {title}
            </h1>

            <Group justify="center" gap="md" className={classes.metadata}>
              {recipeCuisine && (
                <Text className={cormorant.className}>{recipeCuisine}</Text>
              )}

              {cookTime !== null && (
                <Text className={cormorant.className}>{cookTime} min</Text>
              )}

              {recipeServings !== null && (
                <Text className={cormorant.className}>
                  {recipeServings}{" "}
                  {recipeServings === 1 ? "serving" : "servings"}
                </Text>
              )}
            </Group>

            {recipeDisplayTags.length > 0 && (
              <Group justify="center" gap="xs" mt="sm">
                {recipeDisplayTags.map((tag) => (
                  <span key={tag} className={classes.dietaryTag}>
                    {tag}
                  </span>
                ))}
              </Group>
            )}

            {(source !== "themealdb" || !loading) && (
              <RecipeCost estimate={recipeEstimatedCost} />
            )}
          </Box>

          {image && (
            <div className={classes.imageContainer}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image} alt={title} className={classes.recipeImage} />
            </div>
          )}

          <Divider className={classes.divider} />

          {loading ? (
            <Box className={classes.loadingState}>
              <Loader color="#9a603c" size="sm" />
              <Text className={classes.emptyText}>Preparing your recipe…</Text>
            </Box>
          ) : loadError ? (
            <Text className={classes.emptyText}>
              Unable to load recipe details.
            </Text>
          ) : (
            <>
              <section>
                <h2
                  className={`${cormorant.className} ${classes.sectionTitle}`}
                >
                  Ingredients
                </h2>

                {ingredients.length > 0 ? (
                  <div className={classes.ingredientsGrid}>
                    {ingredients.map((ingredient) => (
                      <div
                        key={ingredient.id}
                        className={classes.ingredientRow}
                      >
                        <div className={classes.ingredientIcon}>
                          <IngredientIllustration name={ingredient.name} />
                        </div>

                        <div>
                          <Text
                            className={`${cormorant.className} ${classes.ingredientName}`}
                          >
                            {ingredient.name}
                          </Text>

                          <Text className={classes.ingredientQuantity}>
                            {[ingredient.quantity, ingredient.unit]
                              .filter(Boolean)
                              .join(" ")}
                          </Text>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Text className={classes.emptyText}>
                    No ingredients available.
                  </Text>
                )}
              </section>

              <Divider className={classes.divider} />

              <section>
                <h2
                  className={`${cormorant.className} ${classes.sectionTitle}`}
                >
                  Instructions
                </h2>

                {instructions.length > 0 ? (
                  <Stack gap="lg">
                    {instructions.map((step) => (
                      <div key={step.id} className={classes.instructionRow}>
                        <span
                          className={`${cormorant.className} ${classes.stepNumber}`}
                        >
                          {String(step.step_number).padStart(2, "0")}
                        </span>

                        <Text
                          className={`${cormorant.className} ${classes.instructionText}`}
                        >
                          {step.instruction}
                        </Text>
                      </div>
                    ))}
                  </Stack>
                ) : (
                  <Text className={classes.emptyText}>
                    No instructions available.
                  </Text>
                )}
              </section>

              {opened && videoEmbedUrl && (
                <>
                  <Divider className={classes.divider} />

                  <section>
                    <h2
                      className={`${cormorant.className} ${classes.sectionTitle}`}
                    >
                      Video
                    </h2>

                    <AspectRatio ratio={16 / 9}>
                      <iframe
                        src={videoEmbedUrl}
                        title={`${title} video`}
                        loading="lazy"
                        allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                        referrerPolicy="strict-origin-when-cross-origin"
                        style={{
                          border: "1px solid #c9b99d",
                          borderRadius: 3,
                        }}
                      />
                    </AspectRatio>
                  </section>
                </>
              )}
            </>
          )}

          <Divider className={classes.divider} />

          {source === "themealdb" && (
            <Text
              size="sm"
              c="dimmed"
              ta="center"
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

          <Footer />
        </Stack>
      </main>
    </Modal>
  );
}
