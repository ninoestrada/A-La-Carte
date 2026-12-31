/**
 * À La Carte's recipe creation form.
 * Allows users to create recipes, save drafts, and finish saving existing recipes.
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
import { useEffect } from "react";

import { useRecipeDraft } from "@/hooks/useRecipeDraft";
import { useRecipeDraftSignIn } from "@/hooks/useRecipeDraftSignIn";
import { useRecipeFormFields } from "@/hooks/useRecipeFormFields";
import { useRecipeSubmission } from "@/hooks/useRecipeSubmission";
import { cormorant } from "@/lib/fonts";
import {
  countCharacters,
  MAX_SERVINGS,
  MAX_TITLE_LENGTH,
} from "@/lib/recipes/recipeFormValidation";

import {
  RecipeIngredientFields,
  RecipeInstructionFields,
} from "./RecipeFormSections";

import classes from "./CreateRecipeModal.module.css";

interface CreateRecipeFormProps {
  onSuccess?: (recipeId: string) => void;
  embedded?: boolean;
}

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
  const { draftState, draftSaveError, saveDraft, clearDraft } =
    useRecipeDraft();

  const {
    title,
    setTitle,
    cuisine,
    setCuisine,
    cookTimeMinutes,
    setCookTimeMinutes,
    servings,
    setServings,
    dietaryTags,
    setDietaryTags,
    ingredients,
    instructions,
    photo,
    photoPreviewUrl,
    hasEditedDraft,
    setHasEditedDraft,
    isCookTimeValid,
    isServingsValid,
    isFormValid,
    getDraftFields,
    restoreDraftFields,
    addIngredient,
    removeIngredient,
    updateIngredient,
    addInstruction,
    removeInstruction,
    updateInstruction,
    handlePhotoChange,
  } = useRecipeFormFields();

  const {
    isSaving,
    hasSubmitted,
    formError,
    setFormError,
    recipeSaveStatus,
    hasRestoredDraft,
    handleSaveRecipe,
  } = useRecipeSubmission({
    draftState,
    saveDraft,
    clearDraft,
    getDraftFields,
    restoreDraftFields,
    isFormValid,
    onSuccess,
  });

  const {
    isGuest,
    isCheckingAuth,
    isSigningIn,
    isSignInPending,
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
    if (
      !hasRestoredDraft ||
      !hasEditedDraft ||
      draftState.status !== "ready" ||
      recipeSaveStatus !== "unsaved"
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

        {recipeSaveStatus === "pending" && !isSaving && (
          <Alert className={classes.formAlert} role="status">
            Your recipe save is unfinished. Click Save Recipe to try again.
          </Alert>
        )}

        {recipeSaveStatus === "created" && !isSaving && (
          <Alert className={classes.formAlert} role="status">
            This recipe has already been created. Click Save Recipe to finish
            saving it.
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
            recipeSaveStatus === "saved" ||
            recipeSaveStatus === "unconfirmed"
          }
          loading={isSaving || isSigningIn || isCheckingAuth}
          onClick={
            isGuest
              ? handleSignIn
              : () => {
                  if (!isSignInPending()) {
                    void handleSaveRecipe();
                  }
                }
          }
        >
          {isGuest ? "Sign In to Save Recipe" : "Save Recipe"}
        </Button>
      </Stack>
    </Container>
  );
}
