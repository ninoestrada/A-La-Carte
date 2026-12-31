/**
 * À La Carte's recipe draft operations.
 * Keeps draft storage operations in order and checks account ownership.
 */

import { loadRecipeDraft } from "@/lib/recipes/recipeDraft";
import { createClient } from "@/lib/supabase/client";

const draftOperationQueues = new Map<string, Promise<void>>();

/**
 * Finds a draft operation that has not finished yet.
 *
 * @param draftId - The ID of the recipe draft.
 * @returns The pending operation, if one exists.
 */
export function getPendingDraftOperation(draftId: string) {
  return draftOperationQueues.get(draftId);
}

/**
 * Runs a draft operation after earlier operations for the same draft finish.
 *
 * @param draftId - The ID of the recipe draft.
 * @param operation - The operation to perform.
 * @returns A promise that resolves when the operation finishes.
 */
export function queueDraftOperation(
  draftId: string,
  operation: () => Promise<void>,
): Promise<void> {
  const previousOperation =
    draftOperationQueues.get(draftId) ?? Promise.resolve();

  const pendingOperation = previousOperation
    .catch(() => undefined)
    .then(operation);

  draftOperationQueues.set(draftId, pendingOperation);

  function removeCompletedOperation() {
    if (draftOperationQueues.get(draftId) === pendingOperation) {
      draftOperationQueues.delete(draftId);
    }
  }

  void pendingOperation.then(
    removeCompletedOperation,
    removeCompletedOperation,
  );

  return pendingOperation;
}

/**
 * Checks that the current account is allowed to change the recipe draft.
 *
 * @param draftId - The ID of the recipe draft.
 * @param expectedUserId - The account that owns the form's draft.
 */
export async function verifyDraftAccount(
  draftId: string,
  expectedUserId: string | null,
): Promise<void> {
  const supabase = createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError && authError.name !== "AuthSessionMissingError") {
    throw authError;
  }

  const userId = user?.id ?? null;

  if (userId !== expectedUserId) {
    throw new Error("The current account has changed.");
  }

  const existingDraft = await loadRecipeDraft(draftId, userId);

  if (existingDraft.status === "account-mismatch") {
    throw new Error("The saved recipe draft belongs to another account.");
  }
}
