/**
 * À La Carte's recipe form fields.
 * Manages recipe information, validation, and photo previews.
 */

"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  createRecipeDraftPhoto,
  restoreRecipeDraftPhoto,
  type RecipeDraft,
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

const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * Manages the fields used to create a recipe.
 *
 * @returns The current fields, validation results, and functions for updating them.
 */
export function useRecipeFormFields() {
  const [title, setTitle] = useState("");
  const [cuisine, setCuisine] = useState("");
  const [cookTimeMinutes, setCookTimeMinutes] = useState<number | string>("");
  const [servings, setServings] = useState<number | string>("");
  const [dietaryTags, setDietaryTags] = useState<string[]>([]);

  const [ingredients, setIngredients] = useState([
    { name: "", quantity: "", unit: "" },
  ]);
  const [instructions, setInstructions] = useState([""]);

  const [recipePhoto, setRecipePhoto] = useState<{
    file: File;
    previewUrl: string;
  } | null>(null);

  const currentPhotoPreviewUrl = useRef<string | null>(null);

  const photo = recipePhoto?.file ?? null;
  const photoPreviewUrl = recipePhoto?.previewUrl ?? null;

  const [hasEditedDraft, setHasEditedDraft] = useState(false);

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
   * Updates the recipe photo and replaces its previous preview.
   *
   * @param file - The selected photo, or null if no photo is selected.
   */
  const updatePhoto = useCallback((file: File | null) => {
    const previewUrl = file ? URL.createObjectURL(file) : null;

    if (currentPhotoPreviewUrl.current) {
      URL.revokeObjectURL(currentPhotoPreviewUrl.current);
    }

    currentPhotoPreviewUrl.current = previewUrl;

    setRecipePhoto(file && previewUrl ? { file, previewUrl } : null);
  }, []);

  useEffect(() => {
    return () => {
      if (currentPhotoPreviewUrl.current) {
        URL.revokeObjectURL(currentPhotoPreviewUrl.current);
        currentPhotoPreviewUrl.current = null;
      }
    };
  }, []);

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

  /**
   * Fills the form with the saved recipe information.
   *
   * @param draft - The saved recipe draft.
   */
  const restoreDraftFields = useCallback(
    (draft: RecipeDraft) => {
      setTitle(draft.title);
      setCuisine(draft.cuisine);
      setCookTimeMinutes(draft.cookTimeMinutes);
      setServings(draft.servings);
      setDietaryTags(draft.dietaryTags);
      setIngredients(draft.ingredients);
      setInstructions(draft.instructions);
      updatePhoto(restoreRecipeDraftPhoto(draft.photo));
    },
    [updatePhoto],
  );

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
        updatePhoto(null);
        return;
      }

      if (file.size > MAX_PHOTO_SIZE) {
        alert("Photo must be smaller than 5 MB.");
        updatePhoto(null);
        return;
      }
    }

    updatePhoto(file);
  }

  return {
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
  };
}
