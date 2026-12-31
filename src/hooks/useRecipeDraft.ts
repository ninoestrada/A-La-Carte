/**
 * À La Carte's recipe draft hook.
 * Loads, saves, and clears unfinished recipes in the user's browser.
 */

"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  deleteRecipeDraft,
  getOrCreateRecipeDraftId,
  loadRecipeDraft,
  type RecipeDraft,
  saveRecipeDraft,
  type SaveRecipeDraftOptions,
} from "@/lib/recipes/recipeDraft";
import {
  getPendingDraftOperation,
  queueDraftOperation,
  verifyDraftAccount,
} from "@/lib/recipes/recipeDraftOperations";
import { createClient } from "@/lib/supabase/client";

export type RecipeDraftFields = Omit<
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

export interface UseRecipeDraftResult {
  draftState: RecipeDraftState;
  draftSaveError: string | null;
  saveDraft: (
    fields: RecipeDraftFields,
    options?: SaveRecipeDraftOptions,
  ) => Promise<boolean>;
  clearDraft: () => Promise<boolean>;
}

const draftsBeingCleared = new Set<string>();

/**
 * Loads and saves the recipe draft for the signed-in user or guest.
 * Keeps draft operations in order and protects drafts belonging to other accounts.
 *
 * @returns The saved draft, storage errors, and functions for saving and clearing it.
 */
export function useRecipeDraft(): UseRecipeDraftResult {
  const [draftState, setDraftState] = useState<RecipeDraftState>({
    status: "loading",
  });
  const [draftSaveError, setDraftSaveError] = useState<string | null>(null);

  const isDraftFinalized = useRef(false);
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
        let draftId = getOrCreateRecipeDraftId();
        let pendingOperation = getPendingDraftOperation(draftId);

        while (pendingOperation) {
          await pendingOperation;

          if (!isActive) return;

          draftId = getOrCreateRecipeDraftId();
          pendingOperation = getPendingDraftOperation(draftId);
        }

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
            "Your recipe draft could not be loaded. Recipe draft storage is required before saving.",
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
   * @param options - Whether a rejected submission can be edited again.
   * @returns Whether the draft was saved successfully.
   */
  const saveDraft = useCallback(
    async (
      fields: RecipeDraftFields,
      options?: SaveRecipeDraftOptions,
    ): Promise<boolean> => {
      if (
        draftState.status !== "ready" ||
        isDraftFinalized.current ||
        draftsBeingCleared.has(draftState.draftId)
      ) {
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
        await queueDraftOperation(draft.id, async () => {
          if (getOrCreateRecipeDraftId() !== draft.id) {
            throw new Error("The current recipe draft has changed.");
          }

          await verifyDraftAccount(draft.id, draft.userId);

          if (options) {
            await saveRecipeDraft(draft, options);
          } else {
            await saveRecipeDraft(draft);
          }
        });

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

  /**
   * Removes the recipe draft after the recipe has been successfully saved.
   * Waits for pending saves and keeps the completed form from saving again.
   *
   * @returns Whether the draft was cleared successfully.
   */
  const clearDraft = useCallback(async (): Promise<boolean> => {
    if (
      draftState.status !== "ready" ||
      isDraftFinalized.current ||
      draftsBeingCleared.has(draftState.draftId)
    ) {
      return false;
    }

    const { draftId, userId } = draftState;

    isDraftFinalized.current = true;
    draftsBeingCleared.add(draftId);
    latestSaveRequest.current += 1;

    try {
      await queueDraftOperation(draftId, async () => {
        await verifyDraftAccount(draftId, userId);
        await deleteRecipeDraft(draftId);
      });

      if (isMounted.current) {
        setDraftState((currentState) =>
          currentState.status === "ready" && currentState.draftId === draftId
            ? { ...currentState, draft: null }
            : currentState,
        );

        setDraftSaveError(null);
      }

      return true;
    } catch (error) {
      console.error("Unable to clear recipe draft:", error);

      return false;
    } finally {
      draftsBeingCleared.delete(draftId);
    }
  }, [draftState]);

  return {
    draftState,
    draftSaveError,
    saveDraft,
    clearDraft,
  };
}
