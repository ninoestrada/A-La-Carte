/**
 * À La Carte's recipe draft storage.
 * Saves, loads, and deletes unfinished recipes and their photos in the user's browser.
 */

import { z } from "zod";

const DRAFT_DATABASE_NAME = "a-la-carte";
const DRAFT_DATABASE_VERSION = 1;
const DRAFT_STORE_NAME = "recipe-drafts";
const DRAFT_SESSION_KEY = "a-la-carte-recipe-draft-id";
const DRAFT_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

const recipeDraftIngredientSchema = z.object({
  name: z.string(),
  quantity: z.string(),
  unit: z.string(),
});

const recipeDraftPhotoSchema = z.object({
  blob: z.instanceof(Blob),
  name: z.string().min(1),
  type: z.string(),
  lastModified: z.int(),
});

const recipeDraftSchema = z.object({
  id: z.uuid(),
  version: z.literal(1),
  updatedAt: z.int().nonnegative(),
  userId: z.uuid().nullable(),
  title: z.string(),
  cuisine: z.string(),
  cookTimeMinutes: z.union([z.number(), z.string()]),
  servings: z.union([z.number(), z.string()]),
  dietaryTags: z.array(z.string()),
  ingredients: z.array(recipeDraftIngredientSchema),
  instructions: z.array(z.string()),
  photo: recipeDraftPhotoSchema.nullable(),
  submissionPending: z.literal(true).optional(),
});

type RecipeDraftPhoto = z.infer<typeof recipeDraftPhotoSchema>;

export type RecipeDraft = z.infer<typeof recipeDraftSchema>;

export interface SaveRecipeDraftOptions {
  releaseSubmission?: boolean;
}

export type RecipeDraftLoadResult =
  | { status: "restored"; draft: RecipeDraft }
  | { status: "missing" }
  | { status: "expired" }
  | { status: "invalid" }
  | { status: "account-mismatch" };

/**
 * Opens the recipe draft database and creates the draft store if it does not exist.
 *
 * @returns The recipe draft database.
 */
function openRecipeDraftDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const openRequest = indexedDB.open(
      DRAFT_DATABASE_NAME,
      DRAFT_DATABASE_VERSION,
    );

    let wasBlocked = false;

    openRequest.onupgradeneeded = () => {
      const database = openRequest.result;

      if (!database.objectStoreNames.contains(DRAFT_STORE_NAME)) {
        database.createObjectStore(DRAFT_STORE_NAME, {
          keyPath: "id",
        });
      }
    };

    openRequest.onsuccess = () => {
      const database = openRequest.result;

      if (wasBlocked) {
        database.close();
        return;
      }

      database.onversionchange = () => {
        database.close();
      };

      resolve(database);
    };

    openRequest.onerror = () => {
      reject(
        openRequest.error ??
          new Error("Unable to open the recipe draft database."),
      );
    };

    openRequest.onblocked = () => {
      wasBlocked = true;

      reject(new Error("Another tab is blocking the recipe draft database."));
    };
  });
}

/**
 * Gets the current recipe draft ID or creates one if needed.
 *
 * @returns The recipe draft ID for the current browser tab.
 */
export function getOrCreateRecipeDraftId(): string {
  const existingDraftId = sessionStorage.getItem(DRAFT_SESSION_KEY);

  if (existingDraftId) {
    return existingDraftId;
  }

  const draftId = crypto.randomUUID();

  sessionStorage.setItem(DRAFT_SESSION_KEY, draftId);

  return draftId;
}

/**
 * Saves a new recipe draft or updates an existing one.
 *
 * @param draft - The recipe draft to save.
 * @param options - Whether a rejected submission can be edited again.
 */
export async function saveRecipeDraft(
  draft: RecipeDraft,
  options: SaveRecipeDraftOptions = {},
): Promise<void> {
  const database = await openRecipeDraftDatabase();

  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(DRAFT_STORE_NAME, "readwrite");

      const draftStore = transaction.objectStore(DRAFT_STORE_NAME);
      const loadRequest = draftStore.get(draft.id);
      let saveError: Error | undefined;

      transaction.oncomplete = () => {
        resolve();
      };

      transaction.onerror = () => {
        reject(
          transaction.error ?? new Error("Unable to save the recipe draft."),
        );
      };

      transaction.onabort = () => {
        reject(
          saveError ??
            transaction.error ??
            new Error("The recipe draft was not saved."),
        );
      };

      loadRequest.onsuccess = () => {
        const result = recipeDraftSchema.safeParse(loadRequest.result);
        const existingDraft = result.success ? result.data : null;

        if (existingDraft?.userId && existingDraft.userId !== draft.userId) {
          saveError = new Error(
            "The saved recipe draft belongs to another account.",
          );
          transaction.abort();
          return;
        }

        if (options.releaseSubmission) {
          if (
            !existingDraft?.submissionPending ||
            existingDraft.userId !== draft.userId
          ) {
            saveError = new Error(
              "The submitted recipe draft could not be found.",
            );
            transaction.abort();
            return;
          }

          const editableDraft = { ...existingDraft };
          delete editableDraft.submissionPending;

          draftStore.put({ ...editableDraft, updatedAt: Date.now() });
          return;
        }

        if (existingDraft?.submissionPending) {
          saveError = new Error("The recipe draft has already been submitted.");
          transaction.abort();
          return;
        }

        draftStore.put({
          ...draft,
          updatedAt: Date.now(),
        });
      };
    });
  } finally {
    database.close();
  }
}

/**
 * Loads a saved recipe draft and checks whether it can be restored.
 *
 * @param draftId - The ID of the recipe draft to load.
 * @param userId - The current user's ID, or null if signed out.
 * @returns The saved draft or the reason it could not be restored.
 */
export async function loadRecipeDraft(
  draftId: string,
  userId: string | null,
): Promise<RecipeDraftLoadResult> {
  const database = await openRecipeDraftDatabase();

  try {
    const storedDraft = await new Promise<unknown>((resolve, reject) => {
      const transaction = database.transaction(DRAFT_STORE_NAME, "readonly");

      const draftStore = transaction.objectStore(DRAFT_STORE_NAME);
      const loadRequest = draftStore.get(draftId);

      transaction.oncomplete = () => {
        resolve(loadRequest.result);
      };

      transaction.onerror = () => {
        reject(
          transaction.error ?? new Error("Unable to load the recipe draft."),
        );
      };

      transaction.onabort = () => {
        reject(
          transaction.error ?? new Error("The recipe draft was not loaded."),
        );
      };
    });

    if (storedDraft === undefined) {
      return { status: "missing" };
    }

    const validationResult = recipeDraftSchema.safeParse(storedDraft);

    if (!validationResult.success) {
      return { status: "invalid" };
    }

    const draft = validationResult.data;

    if (draft.userId !== null && draft.userId !== userId) {
      return { status: "account-mismatch" };
    }

    if (
      !draft.submissionPending &&
      Date.now() - draft.updatedAt > DRAFT_MAX_AGE_MS
    ) {
      return { status: "expired" };
    }

    return { status: "restored", draft };
  } finally {
    database.close();
  }
}

/**
 * Deletes a saved recipe draft and clears its ID from the current browser tab.
 *
 * @param draftId - The ID of the recipe draft to delete.
 */
export async function deleteRecipeDraft(draftId: string): Promise<void> {
  const database = await openRecipeDraftDatabase();

  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(DRAFT_STORE_NAME, "readwrite");

      const draftStore = transaction.objectStore(DRAFT_STORE_NAME);

      transaction.oncomplete = () => {
        resolve();
      };

      transaction.onerror = () => {
        reject(
          transaction.error ?? new Error("Unable to delete the recipe draft."),
        );
      };

      transaction.onabort = () => {
        reject(
          transaction.error ?? new Error("The recipe draft was not deleted."),
        );
      };

      draftStore.delete(draftId);
    });

    if (sessionStorage.getItem(DRAFT_SESSION_KEY) === draftId) {
      sessionStorage.removeItem(DRAFT_SESSION_KEY);
    }
  } finally {
    database.close();
  }
}

/**
 * Prepares a selected recipe photo for storage in a draft.
 *
 * @param photo - The selected photo, or null if no photo was selected.
 * @returns The photo data and file information, or null.
 */
export function createRecipeDraftPhoto(
  photo: File | null,
): RecipeDraftPhoto | null {
  if (!photo) {
    return null;
  }

  return {
    blob: photo.slice(0, photo.size, photo.type),
    name: photo.name,
    type: photo.type,
    lastModified: photo.lastModified,
  };
}

/**
 * Restores a saved recipe draft photo as a file.
 *
 * @param photo - The saved photo data, or null if no photo was saved.
 * @returns The restored photo file, or null.
 */
export function restoreRecipeDraftPhoto(
  photo: RecipeDraftPhoto | null,
): File | null {
  if (!photo) {
    return null;
  }

  return new File([photo.blob], photo.name, {
    type: photo.type,
    lastModified: photo.lastModified,
  });
}
