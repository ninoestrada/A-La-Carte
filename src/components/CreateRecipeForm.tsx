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
  Image,
  MultiSelect,
  NumberInput,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { useRecipeDraft } from "@/hooks/useRecipeDraft";
import { useRecipeDraftSignIn } from "@/hooks/useRecipeDraftSignIn";
import { cormorant } from "@/lib/fonts";
import {
  createRecipeDraftPhoto,
  restoreRecipeDraftPhoto,
} from "@/lib/recipes/recipeDraft";
import {
  countCharacters,
  MAX_INGREDIENT_NAME_LENGTH,
  MAX_INGREDIENT_QUANTITY_LENGTH,
  MAX_INGREDIENT_UNIT_LENGTH,
  MAX_INSTRUCTION_LENGTH,
  MAX_PHOTO_SIZE,
  MAX_SERVINGS,
  MAX_TITLE_LENGTH,
} from "@/lib/recipes/recipeFormValidation";
import { createClient } from "@/lib/supabase/client";

import {
  RecipeIngredientFields,
  RecipeInstructionFields,
} from "./RecipeFormSections";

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
  const { draftState, draftSaveError, saveDraft, clearDraft } =
    useRecipeDraft();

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
  const [recipeSaveStatus, setRecipeSaveStatus] = useState<
    "unsaved" | "created" | "saved"
  >("unsaved");

  const [hasRestoredDraft, setHasRestoredDraft] = useState(false);
  const [hasEditedDraft, setHasEditedDraft] = useState(false);

  const createdRecipeId = useRef<string | null>(null);
  const isSubmissionLocked = useRef(false);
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

  /**
   * Collects the current recipe information and photo for draft storage.
   *
   * @returns The current recipe draft fields.
   */
  const getDraftFields = useCallback(
    () => ({
      title,
      cuisine,
      cookTimeMinutes,
      servings,
      dietaryTags,
      ingredients,
      instructions,
      photo: createRecipeDraftPhoto(photo),
    }),
    [
      cookTimeMinutes,
      cuisine,
      dietaryTags,
      ingredients,
      instructions,
      photo,
      servings,
      title,
    ],
  );

  const {
    isGuest,
    isCheckingAuth,
    isSigningIn,
    isSignInPending,
    markSignedOut,
    handleSignIn,
  } = useRecipeDraftSignIn({
    draftState,
    preserveDraft: () => saveDraft(getDraftFields()),
    isSaving,
    onError: setFormError,
  });

  const areRecipeFieldsDisabled =
    isSaving || isSigningIn || recipeSaveStatus !== "unsaved";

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
    if (
      !hasRestoredDraft ||
      !hasEditedDraft ||
      draftState.status !== "ready" ||
      recipeSaveStatus === "saved"
    ) {
      return;
    }

    void saveDraft(getDraftFields());
  }, [
    draftState.status,
    getDraftFields,
    hasEditedDraft,
    hasRestoredDraft,
    recipeSaveStatus,
    saveDraft,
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
   * Prevents repeated submissions and reuses saved information when retrying.
   * Clears the recipe draft only after the recipe and its photo are saved.
   */
  async function handleSaveRecipe() {
    if (isSubmissionLocked.current || isSaving || isSignInPending()) {
      return;
    }

    setFormError(null);
    setHasSubmitted(true);

    if (!isFormValid) return;

    isSubmissionLocked.current = true;
    setIsSaving(true);

    let didSaveRecipe = false;

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        if (
          draftState.status === "unavailable" &&
          !user &&
          (!authError || authError.name === "AuthSessionMissingError")
        ) {
          markSignedOut();
        }

        setFormError("Please sign in to create a recipe.");
        return;
      }

      if (draftState.status === "ready" && draftState.userId !== user.id) {
        setFormError(
          "Your account has changed. Please reopen the recipe form before saving.",
        );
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
        setRecipeSaveStatus("created");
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

      didSaveRecipe = true;
      setRecipeSaveStatus("saved");

      if (draftState.status === "ready") {
        const didClearDraft = await clearDraft();

        if (!didClearDraft) {
          alert(
            "Your recipe was saved, but its draft could not be cleared. Please do not save this draft again.",
          );
        }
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
      if (!didSaveRecipe) {
        isSubmissionLocked.current = false;
      }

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
          disabled={areRecipeFieldsDisabled}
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
          clearable={!areRecipeFieldsDisabled}
          disabled={areRecipeFieldsDisabled}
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
          disabled={areRecipeFieldsDisabled}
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
          disabled={areRecipeFieldsDisabled}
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
          disabled={areRecipeFieldsDisabled}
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
          disabled={areRecipeFieldsDisabled}
          onChange={(value) => {
            setHasEditedDraft(true);
            setDietaryTags(value);
          }}
          searchable
          clearable={!areRecipeFieldsDisabled}
        />

        <RecipeIngredientFields
          ingredients={ingredients}
          hasSubmitted={hasSubmitted}
          disabled={areRecipeFieldsDisabled}
          onAdd={addIngredient}
          onRemove={removeIngredient}
          onUpdate={updateIngredient}
        />

        <RecipeInstructionFields
          instructions={instructions}
          hasSubmitted={hasSubmitted}
          disabled={areRecipeFieldsDisabled}
          onAdd={addInstruction}
          onRemove={removeInstruction}
          onUpdate={updateInstruction}
        />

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

        {isGuest && (
          <Text size="sm" ta="center">
            {draftState.status === "ready"
              ? "Your draft will be saved before you sign in so you can continue editing afterward."
              : "Your recipe draft must be saved before you can sign in here."}
          </Text>
        )}

        <Button
          className={classes.saveButton}
          disabled={
            isSaving ||
            isSigningIn ||
            isCheckingAuth ||
            recipeSaveStatus === "saved"
          }
          loading={isSaving || isSigningIn || isCheckingAuth}
          onClick={isGuest ? handleSignIn : handleSaveRecipe}
        >
          {isGuest ? "Sign In to Save Recipe" : "Save Recipe"}
        </Button>
      </Stack>
    </Container>
  );
}
