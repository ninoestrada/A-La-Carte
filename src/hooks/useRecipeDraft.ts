/**
 * À La Carte's recipe draft hook.
 * Loads and saves unfinished recipes so users can continue editing them.
 */

"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  getOrCreateRecipeDraftId,
  loadRecipeDraft,
  type RecipeDraft,
  saveRecipeDraft,
} from "@/lib/recipes/recipeDraft";
import { createClient } from "@/lib/supabase/client";

type RecipeDraftFields = Omit<
  RecipeDraft,
  "id" | "version" | "updatedAt" | "userId"
>;

type RecipeDraftState =
  | { status: "loading" }
  | {
      status: "ready";
      draftId: string;
      userId: string | null;
      draft: RecipeDraft | null;
    }
  | {
      status: "unavailable";
      message: string;
    };

interface UseRecipeDraftResult {
  draftState: RecipeDraftState;
  draftSaveError: string | null;
  saveDraft: (fields: RecipeDraftFields) => Promise<boolean>;
}

const draftSaveQueues = new Map<string, Promise<void>>();

/**
 * Saves a recipe draft after any earlier saves for the same draft finish.
 *
 * @param draft - The recipe draft to save.
 * @returns A promise that resolves when the draft has been saved.
 */
function queueDraftSave(draft: RecipeDraft): Promise<void> {
  const previousSave = draftSaveQueues.get(draft.id) ?? Promise.resolve();

  const pendingSave = previousSave
    .catch(() => undefined)
    .then(async () => {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError && authError.name !== "AuthSessionMissingError") {
        throw authError;
      }

      const userId = user?.id ?? null;

      if (userId !== draft.userId) {
        throw new Error("The current account has changed.");
      }

      const existingDraft = await loadRecipeDraft(draft.id, userId);

      if (existingDraft.status === "account-mismatch") {
        throw new Error("The saved recipe draft belongs to another account.");
      }

      await saveRecipeDraft(draft);
    });

  draftSaveQueues.set(draft.id, pendingSave);

  function removeCompletedSave() {
    if (draftSaveQueues.get(draft.id) === pendingSave) {
      draftSaveQueues.delete(draft.id);
    }
  }

  void pendingSave.then(removeCompletedSave, removeCompletedSave);

  return pendingSave;
}

/**
 * Loads and saves the recipe draft for the signed-in user or guest.
 * Keeps draft saves in order and prevents changes to another account's draft.
 *
 * @returns The saved draft, storage errors, and function for saving changes.
 */
export function useRecipeDraft(): UseRecipeDraftResult {
  const [draftState, setDraftState] = useState<RecipeDraftState>({
    status: "loading",
  });
  const [draftSaveError, setDraftSaveError] = useState<string | null>(null);

  const isMounted = useRef(false);
  const latestSaveRequest = useRef(0);

  useEffect(() => {
    let isActive = true;

    isMounted.current = true;

    /**
     * Retrieves the current user's saved recipe draft from browser storage.
     */
    async function restoreRecipeDraft() {
      try {
        const supabase = createClient();

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError && authError.name !== "AuthSessionMissingError") {
          throw authError;
        }

        if (!isActive) return;

        const userId = user?.id ?? null;
        const draftId = getOrCreateRecipeDraftId();
        const pendingSave = draftSaveQueues.get(draftId);

        if (pendingSave) {
          await pendingSave;
        }

        if (!isActive) return;

        const draftResult = await loadRecipeDraft(draftId, userId);

        if (!isActive) return;

        if (draftResult.status === "account-mismatch") {
          setDraftState({
            status: "unavailable",
            message: "The saved recipe draft belongs to another account.",
          });
          return;
        }

        setDraftState({
          status: "ready",
          draftId,
          userId,
          draft: draftResult.status === "restored" ? draftResult.draft : null,
        });
      } catch (error) {
        if (!isActive) return;

        console.error("Unable to restore recipe draft:", error);

        setDraftState({
          status: "unavailable",
          message:
            "Your recipe draft could not be loaded. You can still create a recipe.",
        });
      }
    }

    void restoreRecipeDraft();

    return () => {
      isActive = false;
      isMounted.current = false;
    };
  }, []);

  /**
   * Saves the current recipe fields and photo to browser storage.
   *
   * @param fields - The current recipe information.
   * @returns Whether the draft was saved successfully.
   */
  const saveDraft = useCallback(
    async (fields: RecipeDraftFields): Promise<boolean> => {
      if (draftState.status !== "ready") {
        return false;
      }

      const saveRequest = ++latestSaveRequest.current;

      const draft: RecipeDraft = {
        ...fields,
        id: draftState.draftId,
        version: 1,
        updatedAt: Date.now(),
        userId: draftState.userId,
      };

      try {
        await queueDraftSave(draft);

        if (isMounted.current && saveRequest === latestSaveRequest.current) {
          setDraftSaveError(null);
        }

        return true;
      } catch (error) {
        console.error("Unable to save recipe draft:", error);

        if (isMounted.current && saveRequest === latestSaveRequest.current) {
          setDraftSaveError(
            "Your recipe draft could not be saved. Please keep this form open to avoid losing your changes.",
          );
        }

        return false;
      }
    },
    [draftState],
  );

  return {
    draftState,
    draftSaveError,
    saveDraft,
  };
}
