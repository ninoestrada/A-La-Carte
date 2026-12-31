/**
 * À La Carte's recipe submission hook.
 * Saves recipes and finishes interrupted saves without creating another recipe.
 */

"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";

import type {
  RecipeDraftFields,
  UseRecipeDraftResult,
} from "@/hooks/useRecipeDraft";
import {
  restoreRecipeDraftPhoto,
  type RecipeDraft,
} from "@/lib/recipes/recipeDraft";
import { createClient } from "@/lib/supabase/client";

const savedRecipeSchema = z.object({
  recipeId: z.string().min(1),
  wasCreated: z.boolean(),
  imageUrl: z.string().nullable(),
});

const VALIDATION_ERRORS = new Set([
  "Recipe title, ingredients, and instructions are required",
  "Recipe title cannot exceed 100 characters",
  "Cooking time must be a positive whole number",
  "Servings must be a positive whole number",
  "Invalid ingredient data",
  "Invalid instruction data",
]);

interface UseRecipeSubmissionOptions extends Pick<
  UseRecipeDraftResult,
  "draftState" | "saveDraft" | "clearDraft"
> {
  getDraftFields: () => RecipeDraftFields;
  restoreDraftFields: (draft: RecipeDraft) => void;
  isFormValid: boolean;
  onSuccess?: (recipeId: string) => void;
}

/**
 * Restores unfinished submissions and saves the recipe and its photo.
 *
 * @param options - The current recipe fields and draft storage functions.
 * @returns Submission status, errors, and the function for saving a recipe.
 */
export function useRecipeSubmission({
  draftState,
  saveDraft,
  clearDraft,
  getDraftFields,
  restoreDraftFields,
  isFormValid,
  onSuccess,
}: UseRecipeSubmissionOptions) {
  const router = useRouter();

  const [isSaving, setIsSaving] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [recipeSaveStatus, setRecipeSaveStatus] = useState<
    "unsaved" | "pending" | "created" | "saved" | "unconfirmed"
  >("unsaved");

  const [hasRestoredDraft, setHasRestoredDraft] = useState(false);

  const createdRecipeId = useRef<string | null>(null);
  const hasLinkedPhoto = useRef(false);
  const isSubmissionLocked = useRef(false);
  const uploadedPhotoPath = useRef<string | null>(null);

  useEffect(() => {
    if (draftState.status === "loading" || isSubmissionLocked.current) {
      return;
    }

    let isActive = true;

    /**
     * Restores the draft and checks whether its recipe has already been created.
     * Allows an unfinished save to continue without creating another recipe.
     */
    async function restoreRecipe() {
      if (draftState.status === "ready" && draftState.draft) {
        restoreDraftFields(draftState.draft);

        if (draftState.draft.submissionPending) {
          setRecipeSaveStatus("pending");
        }
      }

      if (draftState.status === "ready" && draftState.userId) {
        try {
          const supabase = createClient();

          const { data: existingRecipe, error: recipeLookupError } =
            await supabase
              .from("recipes")
              .select("id, image_url")
              .eq("user_id", draftState.userId)
              .eq("creation_request_id", draftState.draftId)
              .maybeSingle();

          if (recipeLookupError) {
            throw recipeLookupError;
          }

          if (!isActive) return;

          if (existingRecipe) {
            createdRecipeId.current = existingRecipe.id;
            hasLinkedPhoto.current = Boolean(existingRecipe.image_url);
            setRecipeSaveStatus("created");
          }
        } catch (error) {
          if (!isActive) return;

          console.error("Unable to check for a saved recipe:", error);

          if (draftState.draft?.submissionPending) {
            setFormError(
              "Unable to check whether this recipe was saved. Try saving it again.",
            );
          } else {
            setRecipeSaveStatus("unconfirmed");
            setFormError(
              "Unable to check whether this recipe was saved. Reopen the form to try again.",
            );
          }
        }
      }

      if (isActive) {
        setHasRestoredDraft(true);
      }
    }

    void restoreRecipe();

    return () => {
      isActive = false;
    };
  }, [draftState, restoreDraftFields]);

  /**
   * Creates a recipe or finishes saving a recipe that already exists.
   * Uses the same creation request when retrying to avoid duplicate recipes.
   * Clears the recipe draft only after the entire recipe has been saved.
   */
  async function handleSaveRecipe() {
    if (
      isSubmissionLocked.current ||
      isSaving ||
      recipeSaveStatus === "unconfirmed"
    ) {
      return;
    }

    setFormError(null);

    if (draftState.status !== "ready") {
      setFormError(
        "Your recipe draft must be saved before you can create a recipe.",
      );
      return;
    }

    if (recipeSaveStatus === "unsaved") {
      setHasSubmitted(true);

      if (!isFormValid) return;
    }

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
        setFormError("Please sign in to create a recipe.");
        return;
      }

      if (draftState.userId !== user.id) {
        setFormError(
          "Your account has changed. Please reopen the recipe form before saving.",
        );
        return;
      }

      const fields = getDraftFields();
      const photo = restoreRecipeDraftPhoto(fields.photo);
      let recipeId = createdRecipeId.current;

      if (!recipeId) {
        if (recipeSaveStatus === "unsaved") {
          const didSaveDraft = await saveDraft({
            ...fields,
            submissionPending: true,
          });

          if (!didSaveDraft) {
            setFormError(
              "Your recipe draft could not be saved. Keep this form open and try again.",
            );
            return;
          }

          setRecipeSaveStatus("pending");
        }

        const { data: savedRecipe, error: recipeSaveError } =
          await supabase.rpc("create_recipe_once", {
            p_creation_request_id: draftState.draftId,
            p_title: fields.title.trim(),
            p_cuisine: fields.cuisine.trim() || null,
            p_cook_time_minutes:
              fields.cookTimeMinutes === ""
                ? null
                : Number(fields.cookTimeMinutes),
            p_servings: fields.servings === "" ? null : Number(fields.servings),
            p_dietary_tags: fields.dietaryTags,
            p_ingredients: fields.ingredients.map((ingredient) => ({
              name: ingredient.name.trim(),
              quantity: ingredient.quantity.trim(),
              unit: ingredient.unit.trim(),
            })),
            p_instructions: fields.instructions.map((instruction) =>
              instruction.trim(),
            ),
          });

        if (recipeSaveError) {
          if (
            recipeSaveError.code === "P0001" &&
            VALIDATION_ERRORS.has(recipeSaveError.message)
          ) {
            const didReleaseDraft = await saveDraft(fields, {
              releaseSubmission: true,
            });

            if (didReleaseDraft) {
              setRecipeSaveStatus("unsaved");
            }
          }

          alert("Failed to save recipe: " + recipeSaveError.message);
          return;
        }

        const savedRecipeResult = savedRecipeSchema.safeParse(savedRecipe);

        if (!savedRecipeResult.success) {
          alert(
            "Unable to confirm that the recipe was saved. Please try again.",
          );
          return;
        }

        const {
          recipeId: savedRecipeId,
          wasCreated,
          imageUrl,
        } = savedRecipeResult.data;

        recipeId = savedRecipeId;
        createdRecipeId.current = recipeId;
        hasLinkedPhoto.current = Boolean(imageUrl);
        setRecipeSaveStatus("created");

        if (!wasCreated) {
          alert(
            "This recipe was already created. Its saved details will not be changed. Any unfinished photo save will continue.",
          );
        }
      }

      if (photo && !hasLinkedPhoto.current) {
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

        hasLinkedPhoto.current = true;
      }

      if (!recipeId) {
        throw new Error("Recipe ID is missing after saving.");
      }

      didSaveRecipe = true;
      setRecipeSaveStatus("saved");

      const didClearDraft = await clearDraft();

      if (!didClearDraft) {
        alert(
          "Your recipe was saved, but its draft could not be cleared. You can reopen the form to finish clearing the draft.",
        );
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

  return {
    isSaving,
    hasSubmitted,
    formError,
    setFormError,
    recipeSaveStatus,
    hasRestoredDraft,
    handleSaveRecipe,
  };
}
