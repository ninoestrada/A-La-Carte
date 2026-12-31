/**
 * À La Carte's recipe creation form.
 * Allows users to create recipes, save drafts, and continue editing unfinished recipes.
 */

"use client";

import {
  Alert,
  Button,
  Container,
  FileInput,
  Grid,
  Image,
  MultiSelect,
  NumberInput,
  Stack,
  Text,
  Textarea,
  TextInput,
} from "@mantine/core";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useRecipeDraft } from "@/hooks/useRecipeDraft";
import { cormorant } from "@/lib/fonts";
import {
  createRecipeDraftPhoto,
  restoreRecipeDraftPhoto,
} from "@/lib/recipes/recipeDraft";
import { createClient } from "@/lib/supabase/client";

import classes from "./CreateRecipeModal.module.css";

interface CreateRecipeFormProps {
  onSuccess?: (recipeId: string) => void;
  embedded?: boolean;
}

const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

const DIETARY_TAGS = [
  "Vegetarian",
  "Vegan",
  "Gluten-Free",
  "Dairy-Free",
  "Nut-Free",
  "Low-Carb",
  "High-Protein",
];

const MAX_INGREDIENT_NAME_LENGTH = 60;
const MAX_INGREDIENT_QUANTITY_LENGTH = 30;
const MAX_INGREDIENT_UNIT_LENGTH = 30;
const MAX_INSTRUCTION_LENGTH = 1000;
const MAX_PHOTO_SIZE = 5 * 1024 * 1024;
const MAX_SERVINGS = 2147483647;
const MAX_TITLE_LENGTH = 100;

/**
 * Counts the characters in a string after removing surrounding whitespace.
 *
 * @param value - The text to count.
 * @returns The number of characters.
 */
function countCharacters(value: string): number {
  return [...value.trim()].length;
}

/**
 * Displays the recipe creation form and handles restoring and saving recipes.
 * The form can appear on its own page or inside a modal.
 *
 * @param props - The form settings and optional function called after saving.
 * @returns The recipe creation form.
 */
export default function CreateRecipeForm({
  onSuccess,
  embedded = false,
}: CreateRecipeFormProps) {
  const router = useRouter();
  const { draftState, draftSaveError, saveDraft } = useRecipeDraft();

  const [title, setTitle] = useState("");
  const [cuisine, setCuisine] = useState("");
  const [cookTimeMinutes, setCookTimeMinutes] = useState<number | string>("");
  const [servings, setServings] = useState<number | string>("");
  const [dietaryTags, setDietaryTags] = useState<string[]>([]);

  const [ingredients, setIngredients] = useState([
    { name: "", quantity: "", unit: "" },
  ]);
  const [instructions, setInstructions] = useState([""]);

  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [hasRestoredDraft, setHasRestoredDraft] = useState(false);
  const [hasEditedDraft, setHasEditedDraft] = useState(false);

  const createdRecipeId = useRef<string | null>(null);
  const uploadedPhotoPath = useRef<string | null>(null);

  const isCookTimeValid =
    cookTimeMinutes === "" ||
    (typeof cookTimeMinutes === "number" &&
      Number.isInteger(cookTimeMinutes) &&
      cookTimeMinutes > 0);

  const isServingsValid =
    servings === "" ||
    (typeof servings === "number" &&
      Number.isInteger(servings) &&
      servings > 0 &&
      servings <= MAX_SERVINGS);

  const isFormValid =
    countCharacters(title) > 0 &&
    countCharacters(title) <= MAX_TITLE_LENGTH &&
    isCookTimeValid &&
    isServingsValid &&
    ingredients.every(
      (ingredient) =>
        countCharacters(ingredient.name) > 0 &&
        countCharacters(ingredient.name) <= MAX_INGREDIENT_NAME_LENGTH &&
        countCharacters(ingredient.quantity) <=
          MAX_INGREDIENT_QUANTITY_LENGTH &&
        countCharacters(ingredient.unit) <= MAX_INGREDIENT_UNIT_LENGTH,
    ) &&
    instructions.every(
      (instruction) =>
        countCharacters(instruction) > 0 &&
        countCharacters(instruction) <= MAX_INSTRUCTION_LENGTH,
    );

  useEffect(() => {
    if (draftState.status === "loading") {
      return;
    }

    if (draftState.status === "ready" && draftState.draft) {
      const { draft } = draftState;

      setTitle(draft.title);
      setCuisine(draft.cuisine);
      setCookTimeMinutes(draft.cookTimeMinutes);
      setServings(draft.servings);
      setDietaryTags(draft.dietaryTags);
      setIngredients(draft.ingredients);
      setInstructions(draft.instructions);
      setPhoto(restoreRecipeDraftPhoto(draft.photo));
    }

    setHasRestoredDraft(true);
  }, [draftState]);

  useEffect(() => {
    if (!photo) {
      setPhotoPreviewUrl(null);
      return;
    }

    const previewUrl = URL.createObjectURL(photo);

    setPhotoPreviewUrl(previewUrl);

    return () => {
      URL.revokeObjectURL(previewUrl);
    };
  }, [photo]);

  useEffect(() => {
    if (!hasRestoredDraft || !hasEditedDraft || draftState.status !== "ready") {
      return;
    }

    void saveDraft({
      title,
      cuisine,
      cookTimeMinutes,
      servings,
      dietaryTags,
      ingredients,
      instructions,
      photo: createRecipeDraftPhoto(photo),
    });
  }, [
    cookTimeMinutes,
    cuisine,
    dietaryTags,
    draftState.status,
    hasEditedDraft,
    hasRestoredDraft,
    ingredients,
    instructions,
    photo,
    saveDraft,
    servings,
    title,
  ]);

  /**
   * Adds an empty ingredient to the recipe.
   */
  function addIngredient() {
    setHasEditedDraft(true);
    setIngredients([...ingredients, { name: "", quantity: "", unit: "" }]);
  }

  /**
   * Removes an ingredient from the recipe.
   *
   * @param index - The position of the ingredient to remove.
   */
  function removeIngredient(index: number) {
    setHasEditedDraft(true);
    setIngredients(
      ingredients.filter((_, ingredientIndex) => ingredientIndex !== index),
    );
  }

  /**
   * Updates the name, quantity, or unit of an ingredient.
   *
   * @param index - The position of the ingredient to update.
   * @param field - The ingredient field to change.
   * @param value - The new value for the field.
   */
  function updateIngredient(
    index: number,
    field: "name" | "quantity" | "unit",
    value: string,
  ) {
    setHasEditedDraft(true);
    setIngredients(
      ingredients.map((ingredient, ingredientIndex) =>
        ingredientIndex === index
          ? { ...ingredient, [field]: value }
          : ingredient,
      ),
    );
  }

  /**
   * Adds an empty cooking instruction to the recipe.
   */
  function addInstruction() {
    setHasEditedDraft(true);
    setInstructions([...instructions, ""]);
  }

  /**
   * Removes a cooking instruction from the recipe.
   *
   * @param index - The position of the instruction to remove.
   */
  function removeInstruction(index: number) {
    setHasEditedDraft(true);
    setInstructions(
      instructions.filter((_, instructionIndex) => instructionIndex !== index),
    );
  }

  /**
   * Updates the text of a cooking instruction.
   *
   * @param index - The position of the instruction to update.
   * @param value - The new instruction text.
   */
  function updateInstruction(index: number, value: string) {
    setHasEditedDraft(true);
    setInstructions(
      instructions.map((instruction, instructionIndex) =>
        instructionIndex === index ? value : instruction,
      ),
    );
  }

  /**
   * Checks the selected photo's file type and size before adding it to the recipe.
   *
   * @param file - The selected photo, or null if the photo was removed.
   */
  function handlePhotoChange(file: File | null) {
    setHasEditedDraft(true);

    if (file) {
      if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
        alert("Please select a JPEG, PNG, or WebP image.");
        setPhoto(null);
        return;
      }

      if (file.size > MAX_PHOTO_SIZE) {
        alert("Photo must be smaller than 5 MB.");
        setPhoto(null);
        return;
      }
    }

    setPhoto(file);
  }

  /**
   * Validates and saves the recipe for the signed-in user.
   * Uploads the selected photo and links it to the saved recipe.
   * Reuses the saved recipe and uploaded photo when retrying a failed save
   * to avoid creating duplicate recipes or uploading the same photo twice.
   */
  async function handleSaveRecipe() {
    if (isSaving) return;

    setFormError(null);
    setHasSubmitted(true);

    if (!isFormValid) return;

    setIsSaving(true);

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setFormError("Please sign in to create a recipe.");
        return;
      }

      let recipeId = createdRecipeId.current;

      if (!recipeId) {
        const { data: savedRecipeId, error: recipeSaveError } =
          await supabase.rpc("create_recipe", {
            p_title: title.trim(),
            p_cuisine: cuisine.trim() || null,
            p_cook_time_minutes:
              cookTimeMinutes === "" ? null : Number(cookTimeMinutes),
            p_servings: servings === "" ? null : Number(servings),
            p_dietary_tags: dietaryTags,
            p_ingredients: ingredients.map((ingredient) => ({
              name: ingredient.name.trim(),
              quantity: ingredient.quantity.trim(),
              unit: ingredient.unit.trim(),
            })),
            p_instructions: instructions.map((instruction) =>
              instruction.trim(),
            ),
          });

        if (recipeSaveError) {
          alert("Failed to save recipe: " + recipeSaveError.message);
          return;
        }

        if (!savedRecipeId) {
          alert("Recipe was not created.");
          return;
        }

        recipeId = savedRecipeId;
        createdRecipeId.current = recipeId;
      }

      if (photo) {
        let photoPath = uploadedPhotoPath.current;

        if (!photoPath) {
          const fileExtension = photo.name.split(".").pop()?.toLowerCase();

          photoPath = `${user.id}/${recipeId}/${crypto.randomUUID()}.${fileExtension}`;

          const { error: photoUploadError } = await supabase.storage
            .from("recipe-images")
            .upload(photoPath, photo, {
              contentType: photo.type,
              upsert: false,
            });

          if (photoUploadError) {
            alert(
              "Recipe saved, but photo upload failed: " +
                photoUploadError.message,
            );
            return;
          }

          uploadedPhotoPath.current = photoPath;
        }

        const { error: photoLinkError } = await supabase
          .from("recipes")
          .update({ image_url: photoPath })
          .eq("id", recipeId)
          .eq("user_id", user.id)
          .select("id")
          .single();

        if (photoLinkError) {
          alert(
            "Photo uploaded, but failed to link it to the recipe: " +
              photoLinkError.message,
          );
          return;
        }
      }

      if (!recipeId) {
        throw new Error("Recipe ID is missing after saving.");
      }

      if (onSuccess) {
        onSuccess(recipeId);
      } else {
        router.push(`/recipes/${recipeId}`);
      }
    } catch (error) {
      console.error("Unexpected error saving recipe:", error);
      alert("An unexpected error occurred while saving the recipe.");
    } finally {
      setIsSaving(false);
    }
  }

  if (draftState.status === "loading" || !hasRestoredDraft) {
    return (
      <Text size="sm" ta="center" py="xl">
        Loading recipe draft...
      </Text>
    );
  }

  return (
    <Container
      size={embedded ? "100%" : "sm"}
      py={embedded ? 0 : "xl"}
      px={embedded ? 0 : undefined}
      className={`${cormorant.className} ${classes.recipeForm}`}
    >
      {!embedded && <h1 className={classes.pageTitle}>Create Recipe</h1>}

      <Stack gap="md">
        {draftState.status === "unavailable" && (
          <Alert className={classes.formAlert} role="alert">
            {draftState.message}
          </Alert>
        )}

        {draftSaveError && (
          <Alert className={classes.formAlert} role="alert">
            {draftSaveError}
          </Alert>
        )}

        <TextInput
          label="Recipe Title"
          placeholder="e.g. Spaghetti Carbonara"
          required
          value={title}
          onChange={(event) => {
            setHasEditedDraft(true);
            setTitle(event.currentTarget.value);
          }}
          error={
            (hasSubmitted || title.length > 0) && countCharacters(title) === 0
              ? "Recipe title is required"
              : countCharacters(title) > MAX_TITLE_LENGTH
                ? `Recipe title cannot exceed ${MAX_TITLE_LENGTH} characters`
                : undefined
          }
        />

        <FileInput
          label="Recipe Photo"
          placeholder="Choose a photo"
          accept="image/jpeg,image/png,image/webp"
          value={photo}
          onChange={handlePhotoChange}
          clearable
          disabled={isSaving || createdRecipeId.current !== null}
        />

        {photoPreviewUrl && (
          <Image
            src={photoPreviewUrl}
            alt="Recipe preview"
            radius="md"
            fit="cover"
            h={250}
          />
        )}

        <TextInput
          label="Cuisine"
          placeholder="e.g. Italian"
          value={cuisine}
          onChange={(event) => {
            setHasEditedDraft(true);
            setCuisine(event.currentTarget.value);
          }}
        />

        <NumberInput
          label="Cook Time (minutes)"
          placeholder="e.g. 30"
          min={1}
          allowDecimal={false}
          value={cookTimeMinutes}
          onChange={(value) => {
            setHasEditedDraft(true);
            setCookTimeMinutes(value);
          }}
          error={
            !isCookTimeValid
              ? "Cooking time must be a positive whole number"
              : undefined
          }
        />

        <NumberInput
          label="Servings"
          placeholder="e.g. 4"
          min={1}
          max={MAX_SERVINGS}
          allowDecimal={false}
          value={servings}
          onChange={(value) => {
            setHasEditedDraft(true);
            setServings(value);
          }}
          disabled={isSaving || createdRecipeId.current !== null}
          error={
            !isServingsValid
              ? "Servings must be a valid positive whole number"
              : undefined
          }
        />

        <MultiSelect
          label="Dietary Tags"
          placeholder="Select dietary preferences"
          data={DIETARY_TAGS}
          value={dietaryTags}
          onChange={(value) => {
            setHasEditedDraft(true);
            setDietaryTags(value);
          }}
          searchable
          clearable
        />

        <h2 className={classes.sectionTitle}>Ingredients</h2>

        {ingredients.map((ingredient, index) => (
          <Grid key={index} align="start">
            <Grid.Col span={{ base: 12, sm: 5 }}>
              <TextInput
                label="Ingredient"
                placeholder="e.g. Flour"
                required
                value={ingredient.name}
                onChange={(event) =>
                  updateIngredient(index, "name", event.currentTarget.value)
                }
                error={
                  (hasSubmitted || ingredient.name.length > 0) &&
                  countCharacters(ingredient.name) === 0
                    ? "Ingredient name is required"
                    : countCharacters(ingredient.name) >
                        MAX_INGREDIENT_NAME_LENGTH
                      ? `Ingredient name cannot exceed ${MAX_INGREDIENT_NAME_LENGTH} characters`
                      : undefined
                }
              />
            </Grid.Col>

            <Grid.Col span={{ base: 6, sm: 2 }}>
              <TextInput
                label="Quantity"
                placeholder="e.g. 2"
                value={ingredient.quantity}
                onChange={(event) =>
                  updateIngredient(index, "quantity", event.currentTarget.value)
                }
                error={
                  countCharacters(ingredient.quantity) >
                  MAX_INGREDIENT_QUANTITY_LENGTH
                    ? `Quantity cannot exceed ${MAX_INGREDIENT_QUANTITY_LENGTH} characters`
                    : undefined
                }
              />
            </Grid.Col>

            <Grid.Col span={{ base: 6, sm: 2 }}>
              <TextInput
                label="Unit"
                placeholder="e.g. cups"
                value={ingredient.unit}
                onChange={(event) =>
                  updateIngredient(index, "unit", event.currentTarget.value)
                }
                error={
                  countCharacters(ingredient.unit) > MAX_INGREDIENT_UNIT_LENGTH
                    ? `Unit cannot exceed ${MAX_INGREDIENT_UNIT_LENGTH} characters`
                    : undefined
                }
              />
            </Grid.Col>

            <Grid.Col
              span={{ base: 12, sm: 3 }}
              className={classes.removeColumn}
            >
              <Button
                variant="subtle"
                className={classes.removeButton}
                onClick={() => removeIngredient(index)}
                disabled={ingredients.length === 1}
              >
                Remove
              </Button>
            </Grid.Col>
          </Grid>
        ))}

        <Button variant="outline" onClick={addIngredient}>
          + Add Ingredient
        </Button>

        <h2 className={classes.sectionTitle}>Cooking Instructions</h2>

        {instructions.map((instruction, index) => (
          <Grid key={index} align="start">
            <Grid.Col span={{ base: 12, sm: 10 }}>
              <Textarea
                label={`Step ${index + 1}`}
                placeholder="Describe what to do..."
                required
                autosize
                minRows={2}
                value={instruction}
                onChange={(event) =>
                  updateInstruction(index, event.currentTarget.value)
                }
                error={
                  (hasSubmitted || instruction.length > 0) &&
                  countCharacters(instruction) === 0
                    ? "Cooking instruction is required"
                    : countCharacters(instruction) > MAX_INSTRUCTION_LENGTH
                      ? `Cooking instructions cannot exceed ${MAX_INSTRUCTION_LENGTH} characters`
                      : undefined
                }
              />
            </Grid.Col>

            <Grid.Col
              span={{ base: 12, sm: 2 }}
              className={`${classes.removeColumn} ${classes.removeStepColumn}`}
            >
              <Button
                variant="subtle"
                className={classes.removeButton}
                onClick={() => removeInstruction(index)}
                disabled={instructions.length === 1}
              >
                Remove
              </Button>
            </Grid.Col>
          </Grid>
        ))}

        <Button variant="outline" onClick={addInstruction}>
          + Add Step
        </Button>

        {hasSubmitted && !isFormValid && (
          <Text size="sm" c="red">
            Please correct the highlighted fields before saving your recipe.
          </Text>
        )}

        {formError && (
          <Alert
            className={classes.formAlert}
            role="alert"
            withCloseButton
            onClose={() => setFormError(null)}
          >
            {formError}
          </Alert>
        )}

        <Button
          className={classes.saveButton}
          disabled={isSaving}
          loading={isSaving}
          onClick={handleSaveRecipe}
        >
          Save Recipe
        </Button>
      </Stack>
    </Container>
  );
}
