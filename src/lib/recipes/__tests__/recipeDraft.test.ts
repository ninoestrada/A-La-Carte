/**
 * À La Carte's recipe draft storage tests.
 * Checks draft persistence, photo restoration, and error handling.
 *
 * @vitest-environment node
 */

import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createRecipeDraftPhoto,
  deleteRecipeDraft,
  getOrCreateRecipeDraftId,
  loadRecipeDraft,
  restoreRecipeDraftPhoto,
  saveRecipeDraft,
} from "../recipeDraft";

import type { RecipeDraft } from "../recipeDraft";

const DRAFT_DATABASE_NAME = "a-la-carte";
const DRAFT_DATABASE_VERSION = 1;
const DRAFT_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const DRAFT_SESSION_KEY = "a-la-carte-recipe-draft-id";
const DRAFT_STORE_NAME = "recipe-drafts";

const OTHER_USER_ID = "550e8400-e29b-41d4-a716-446655440001";
const USER_ID = "550e8400-e29b-41d4-a716-446655440000";

/**
 * Creates a recipe draft with sample form information.
 *
 * @param overrides - Optional values to replace in the draft.
 * @returns A recipe draft for testing.
 */
function createTestDraft(overrides: Partial<RecipeDraft> = {}): RecipeDraft {
  return {
    id: getOrCreateRecipeDraftId(),
    version: 1,
    updatedAt: Date.now(),
    userId: null,
    title: "Homemade Pasta",
    cuisine: "Italian",
    cookTimeMinutes: 30,
    servings: 4,
    dietaryTags: ["Vegetarian"],
    ingredients: [
      {
        name: "Flour",
        quantity: "200",
        unit: "g",
      },
      {
        name: "Eggs",
        quantity: "2",
        unit: "",
      },
    ],
    instructions: ["Mix the ingredients.", "Knead the dough."],
    photo: null,
    ...overrides,
  };
}

/**
 * Stores draft data directly to test invalid saved records.
 *
 * @param draft - The draft data to store.
 */
async function storeTestDraft(draft: Record<string, unknown>): Promise<void> {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DRAFT_DATABASE_NAME, DRAFT_DATABASE_VERSION);

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(DRAFT_STORE_NAME, "readwrite");

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);

      transaction.objectStore(DRAFT_STORE_NAME).put(draft);
    });
  } finally {
    database.close();
  }
}

describe("recipeDraft", () => {
  beforeEach(() => {
    const sessionValues = new Map<string, string>();

    vi.stubGlobal("indexedDB", new IDBFactory());

    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => sessionValues.get(key) ?? null,
      setItem: (key: string, value: string) => {
        sessionValues.set(key, value);
      },
      removeItem: (key: string) => {
        sessionValues.delete(key);
      },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe("getOrCreateRecipeDraftId", () => {
    it("creates and reuses the draft ID for the current session", () => {
      const draftId = getOrCreateRecipeDraftId();

      expect(draftId).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );

      expect(sessionStorage.getItem(DRAFT_SESSION_KEY)).toBe(draftId);
      expect(getOrCreateRecipeDraftId()).toBe(draftId);
    });
  });

  describe("saveRecipeDraft", () => {
    it("saves and restores all recipe fields", async () => {
      const draft = createTestDraft();

      vi.spyOn(Date, "now").mockReturnValue(draft.updatedAt);

      await saveRecipeDraft(draft);

      expect(await loadRecipeDraft(draft.id, null)).toEqual({
        status: "restored",
        draft,
      });
    });

    it("updates an existing draft and its last saved time", async () => {
      const draft = createTestDraft();

      await saveRecipeDraft(draft);

      const updatedAt = draft.updatedAt + 1000;

      vi.spyOn(Date, "now").mockReturnValue(updatedAt);

      const updatedDraft = {
        ...draft,
        title: "Fresh Homemade Pasta",
        servings: 6,
      };

      await saveRecipeDraft(updatedDraft);

      expect(await loadRecipeDraft(draft.id, null)).toEqual({
        status: "restored",
        draft: {
          ...updatedDraft,
          updatedAt,
        },
      });
    });

    it("preserves incomplete recipe fields", async () => {
      const draft = createTestDraft({
        title: "",
        cuisine: "",
        cookTimeMinutes: "",
        servings: "",
        dietaryTags: [],
        ingredients: [
          {
            name: "",
            quantity: "",
            unit: "",
          },
        ],
        instructions: [""],
      });

      vi.spyOn(Date, "now").mockReturnValue(draft.updatedAt);

      await saveRecipeDraft(draft);

      expect(await loadRecipeDraft(draft.id, null)).toEqual({
        status: "restored",
        draft,
      });
    });

    it("rejects when the draft database cannot be opened", async () => {
      const draft = createTestDraft();

      vi.spyOn(indexedDB, "open").mockImplementation(() => {
        throw new Error("Database unavailable");
      });

      await expect(saveRecipeDraft(draft)).rejects.toThrow(
        "Database unavailable",
      );
    });
  });

  describe("loadRecipeDraft", () => {
    it("returns missing when no saved draft exists", async () => {
      const draftId = getOrCreateRecipeDraftId();

      expect(await loadRecipeDraft(draftId, null)).toEqual({
        status: "missing",
      });
    });

    it.each([
      {
        description: "malformed recipe fields",
        overrides: { title: null },
      },
      {
        description: "an unsupported draft version",
        overrides: { version: 2 },
      },
    ])("rejects $description", async ({ overrides }) => {
      const draft = createTestDraft();

      await saveRecipeDraft(draft);

      await storeTestDraft({
        ...draft,
        ...overrides,
      });

      expect(await loadRecipeDraft(draft.id, null)).toEqual({
        status: "invalid",
      });
    });

    it("restores drafts until they exceed the expiration period", async () => {
      const draft = createTestDraft();

      const currentTime = vi
        .spyOn(Date, "now")
        .mockReturnValue(draft.updatedAt);

      await saveRecipeDraft(draft);

      currentTime.mockReturnValue(draft.updatedAt + DRAFT_MAX_AGE_MS);

      expect(await loadRecipeDraft(draft.id, null)).toMatchObject({
        status: "restored",
      });

      currentTime.mockReturnValue(draft.updatedAt + DRAFT_MAX_AGE_MS + 1);

      expect(await loadRecipeDraft(draft.id, null)).toEqual({
        status: "expired",
      });
    });

    it.each([
      {
        description: "a guest restoring a guest draft",
        draftUserId: null,
        currentUserId: null,
        expectedStatus: "restored",
      },
      {
        description: "a signed-in user restoring a guest draft",
        draftUserId: null,
        currentUserId: USER_ID,
        expectedStatus: "restored",
      },
      {
        description: "the owner restoring a saved draft",
        draftUserId: USER_ID,
        currentUserId: USER_ID,
        expectedStatus: "restored",
      },
      {
        description: "another account restoring an owned draft",
        draftUserId: USER_ID,
        currentUserId: OTHER_USER_ID,
        expectedStatus: "account-mismatch",
      },
      {
        description: "a signed-out user restoring an owned draft",
        draftUserId: USER_ID,
        currentUserId: null,
        expectedStatus: "account-mismatch",
      },
    ])(
      "handles $description",
      async ({ draftUserId, currentUserId, expectedStatus }) => {
        const draft = createTestDraft({
          userId: draftUserId,
        });

        await saveRecipeDraft(draft);

        expect(await loadRecipeDraft(draft.id, currentUserId)).toMatchObject({
          status: expectedStatus,
        });
      },
    );
  });

  describe("deleteRecipeDraft", () => {
    it("deletes the saved draft and clears its session ID", async () => {
      const draft = createTestDraft();

      await saveRecipeDraft(draft);
      await deleteRecipeDraft(draft.id);

      expect(await loadRecipeDraft(draft.id, null)).toEqual({
        status: "missing",
      });

      expect(sessionStorage.getItem(DRAFT_SESSION_KEY)).toBeNull();
    });

    it("preserves the current session ID when deleting another draft", async () => {
      const currentDraftId = getOrCreateRecipeDraftId();
      const otherDraftId = crypto.randomUUID();

      const otherDraft = createTestDraft({
        id: otherDraftId,
      });

      await saveRecipeDraft(otherDraft);
      await deleteRecipeDraft(otherDraftId);

      expect(await loadRecipeDraft(otherDraftId, null)).toEqual({
        status: "missing",
      });

      expect(sessionStorage.getItem(DRAFT_SESSION_KEY)).toBe(currentDraftId);
    });
  });

  describe("recipe draft photos", () => {
    it("preserves photo contents and metadata through draft storage", async () => {
      const photoContents = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

      const photo = new File([photoContents], "pasta.png", {
        type: "image/png",
        lastModified: 1700000000000,
      });

      const draft = createTestDraft({
        photo: createRecipeDraftPhoto(photo),
      });

      await saveRecipeDraft(draft);

      const result = await loadRecipeDraft(draft.id, null);

      if (result.status !== "restored") {
        throw new Error("Expected the recipe draft to be restored.");
      }

      const restoredPhoto = restoreRecipeDraftPhoto(result.draft.photo);

      if (!restoredPhoto) {
        throw new Error("Expected the recipe photo to be restored.");
      }

      expect(restoredPhoto).toBeInstanceOf(File);
      expect(restoredPhoto.name).toBe(photo.name);
      expect(restoredPhoto.type).toBe(photo.type);
      expect(restoredPhoto.size).toBe(photo.size);
      expect(restoredPhoto.lastModified).toBe(photo.lastModified);

      expect(await restoredPhoto.arrayBuffer()).toEqual(
        await photo.arrayBuffer(),
      );
    });

    it("preserves the absence of a selected photo", () => {
      expect(createRecipeDraftPhoto(null)).toBeNull();
      expect(restoreRecipeDraftPhoto(null)).toBeNull();
    });
  });
});
