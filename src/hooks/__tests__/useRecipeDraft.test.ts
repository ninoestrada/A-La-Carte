/**
 * À La Carte's recipe draft hook tests.
 * Checks that drafts are restored, saved in order, cleared, and protected from other accounts.
 */

import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useRecipeDraft } from "@/hooks/useRecipeDraft";
import type { RecipeDraft } from "@/lib/recipes/recipeDraft";

const {
  deleteRecipeDraftMock,
  getOrCreateRecipeDraftIdMock,
  getUserMock,
  loadRecipeDraftMock,
  saveRecipeDraftMock,
} = vi.hoisted(() => ({
  deleteRecipeDraftMock: vi.fn(),
  getOrCreateRecipeDraftIdMock: vi.fn(),
  getUserMock: vi.fn(),
  loadRecipeDraftMock: vi.fn(),
  saveRecipeDraftMock: vi.fn(),
}));

const DRAFT_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_USER_ID = "22222222-2222-4222-8222-222222222222";
const USER_ID = "33333333-3333-4333-8333-333333333333";
const NEW_DRAFT_ID = "44444444-4444-4444-8444-444444444444";

const RECIPE_FIELDS = {
  title: "Homemade Pasta",
  cuisine: "Italian",
  cookTimeMinutes: 30,
  servings: 4,
  dietaryTags: ["Vegetarian"],
  ingredients: [{ name: "Flour", quantity: "2", unit: "cups" }],
  instructions: ["Prepare the pasta."],
  photo: null,
};

vi.mock("@/lib/recipes/recipeDraft", () => ({
  deleteRecipeDraft: deleteRecipeDraftMock,
  getOrCreateRecipeDraftId: getOrCreateRecipeDraftIdMock,
  loadRecipeDraft: loadRecipeDraftMock,
  saveRecipeDraft: saveRecipeDraftMock,
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getUser: getUserMock,
    },
  }),
}));

beforeEach(() => {
  vi.resetAllMocks();

  getOrCreateRecipeDraftIdMock.mockReturnValue(DRAFT_ID);

  getUserMock.mockResolvedValue({
    data: { user: null },
    error: null,
  });

  loadRecipeDraftMock.mockResolvedValue({
    status: "missing",
  });

  saveRecipeDraftMock.mockResolvedValue(undefined);
  deleteRecipeDraftMock.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

/**
 * Creates a saved recipe draft for testing.
 *
 * @param userId - The owner of the draft, or null for a guest.
 * @returns The saved recipe draft.
 */
function createTestDraft(userId: string | null = null): RecipeDraft {
  return {
    ...RECIPE_FIELDS,
    id: DRAFT_ID,
    version: 1,
    updatedAt: Date.now(),
    userId,
  };
}

describe("useRecipeDraft", () => {
  describe("Draft restoration", () => {
    it("starts in the loading state", () => {
      const { result } = renderHook(() => useRecipeDraft());

      expect(result.current.draftState.status).toBe("loading");
    });

    it("loads an empty draft for a guest", async () => {
      const { result } = renderHook(() => useRecipeDraft());

      await waitFor(() => {
        expect(result.current.draftState).toEqual({
          status: "ready",
          draftId: DRAFT_ID,
          userId: null,
          draft: null,
        });
      });
    });

    it("restores a saved recipe draft", async () => {
      const draft = createTestDraft();

      loadRecipeDraftMock.mockResolvedValue({
        status: "restored",
        draft,
      });

      const { result } = renderHook(() => useRecipeDraft());

      await waitFor(() => {
        expect(result.current.draftState).toEqual({
          status: "ready",
          draftId: DRAFT_ID,
          userId: null,
          draft,
        });
      });
    });

    it("restores a draft belonging to the signed-in user", async () => {
      const draft = createTestDraft(USER_ID);

      getUserMock.mockResolvedValue({
        data: { user: { id: USER_ID } },
        error: null,
      });

      loadRecipeDraftMock.mockResolvedValue({
        status: "restored",
        draft,
      });

      const { result } = renderHook(() => useRecipeDraft());

      await waitFor(() => {
        expect(result.current.draftState).toEqual({
          status: "ready",
          draftId: DRAFT_ID,
          userId: USER_ID,
          draft,
        });
      });
    });

    it("prevents restoring a draft belonging to another account", async () => {
      loadRecipeDraftMock.mockResolvedValue({
        status: "account-mismatch",
      });

      const { result } = renderHook(() => useRecipeDraft());

      await waitFor(() => {
        expect(result.current.draftState).toEqual({
          status: "unavailable",
          message: "The saved recipe draft belongs to another account.",
        });
      });

      expect(saveRecipeDraftMock).not.toHaveBeenCalled();

      await act(async () => {
        expect(await result.current.clearDraft()).toBe(false);
      });

      expect(deleteRecipeDraftMock).not.toHaveBeenCalled();
    });

    it.each(["expired", "invalid"])(
      "starts with an empty form when a draft is %s",
      async (status) => {
        loadRecipeDraftMock.mockResolvedValue({ status });

        const { result } = renderHook(() => useRecipeDraft());

        await waitFor(() => {
          expect(result.current.draftState).toEqual({
            status: "ready",
            draftId: DRAFT_ID,
            userId: null,
            draft: null,
          });
        });
      },
    );

    it("reports a storage error when a draft cannot be loaded", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);

      loadRecipeDraftMock.mockRejectedValue(new Error("Storage unavailable"));

      const { result } = renderHook(() => useRecipeDraft());

      await waitFor(() => {
        expect(result.current.draftState.status).toBe("unavailable");
      });
    });
  });

  describe("Draft saving", () => {
    it("saves the current recipe information", async () => {
      const { result } = renderHook(() => useRecipeDraft());

      await waitFor(() => {
        expect(result.current.draftState.status).toBe("ready");
      });

      await act(async () => {
        expect(await result.current.saveDraft(RECIPE_FIELDS)).toBe(true);
      });

      expect(saveRecipeDraftMock).toHaveBeenCalledWith({
        ...RECIPE_FIELDS,
        id: DRAFT_ID,
        version: 1,
        updatedAt: expect.any(Number),
        userId: null,
      });
    });

    it("saves recipe changes in the order they were received", async () => {
      let finishFirstSave: () => void = () => undefined;

      saveRecipeDraftMock.mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            finishFirstSave = resolve;
          }),
      );

      const { result } = renderHook(() => useRecipeDraft());

      await waitFor(() => {
        expect(result.current.draftState.status).toBe("ready");
      });

      let firstSave!: Promise<boolean>;
      let secondSave!: Promise<boolean>;

      act(() => {
        firstSave = result.current.saveDraft({
          ...RECIPE_FIELDS,
          title: "Pasta",
        });

        secondSave = result.current.saveDraft({
          ...RECIPE_FIELDS,
          title: "Homemade Pasta",
        });
      });

      await waitFor(() => {
        expect(saveRecipeDraftMock).toHaveBeenCalledTimes(1);
      });

      await act(async () => {
        finishFirstSave();
        await Promise.all([firstSave, secondSave]);
      });

      expect(saveRecipeDraftMock).toHaveBeenCalledTimes(2);

      expect(saveRecipeDraftMock).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ title: "Pasta" }),
      );

      expect(saveRecipeDraftMock).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ title: "Homemade Pasta" }),
      );
    });

    it("prevents saving after the signed-in account changes", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);

      getUserMock.mockResolvedValue({
        data: { user: { id: USER_ID } },
        error: null,
      });

      const { result } = renderHook(() => useRecipeDraft());

      await waitFor(() => {
        expect(result.current.draftState.status).toBe("ready");
      });

      getUserMock.mockResolvedValue({
        data: { user: { id: OTHER_USER_ID } },
        error: null,
      });

      await act(async () => {
        expect(await result.current.saveDraft(RECIPE_FIELDS)).toBe(false);
      });

      expect(saveRecipeDraftMock).not.toHaveBeenCalled();
      expect(result.current.draftSaveError).not.toBeNull();
    });

    it("reports a storage error when saving fails", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);

      saveRecipeDraftMock.mockRejectedValueOnce(
        new Error("Storage unavailable"),
      );

      const { result } = renderHook(() => useRecipeDraft());

      await waitFor(() => {
        expect(result.current.draftState.status).toBe("ready");
      });

      await act(async () => {
        expect(await result.current.saveDraft(RECIPE_FIELDS)).toBe(false);
      });

      expect(result.current.draftSaveError).not.toBeNull();
    });

    it("clears the storage error after a successful retry", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);

      saveRecipeDraftMock.mockRejectedValueOnce(
        new Error("Storage unavailable"),
      );

      const { result } = renderHook(() => useRecipeDraft());

      await waitFor(() => {
        expect(result.current.draftState.status).toBe("ready");
      });

      await act(async () => {
        await result.current.saveDraft(RECIPE_FIELDS);
      });

      expect(result.current.draftSaveError).not.toBeNull();

      await act(async () => {
        expect(await result.current.saveDraft(RECIPE_FIELDS)).toBe(true);
      });

      expect(result.current.draftSaveError).toBeNull();
    });

    it("does not save a draft before restoration finishes", async () => {
      const { result } = renderHook(() => useRecipeDraft());

      await act(async () => {
        expect(await result.current.saveDraft(RECIPE_FIELDS)).toBe(false);
      });

      expect(saveRecipeDraftMock).not.toHaveBeenCalled();
    });
  });

  describe("Draft clearing", () => {
    it("waits for pending saves before clearing the draft and prevents later saves", async () => {
      const draft = createTestDraft(USER_ID);

      getUserMock.mockResolvedValue({
        data: { user: { id: USER_ID } },
        error: null,
      });

      loadRecipeDraftMock.mockResolvedValue({
        status: "restored",
        draft,
      });

      let finishFirstSave: () => void = () => undefined;

      saveRecipeDraftMock.mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            finishFirstSave = resolve;
          }),
      );

      const { result } = renderHook(() => useRecipeDraft());

      await waitFor(() => {
        expect(result.current.draftState.status).toBe("ready");
      });

      let firstSave!: Promise<boolean>;
      let secondSave!: Promise<boolean>;
      let clearRequest!: Promise<boolean>;
      let blockedSave!: Promise<boolean>;

      act(() => {
        firstSave = result.current.saveDraft({
          ...RECIPE_FIELDS,
          title: "Pasta",
        });

        secondSave = result.current.saveDraft({
          ...RECIPE_FIELDS,
          title: "Homemade Pasta",
        });

        clearRequest = result.current.clearDraft();

        blockedSave = result.current.saveDraft({
          ...RECIPE_FIELDS,
          title: "A Late Change",
        });
      });

      await waitFor(() => {
        expect(saveRecipeDraftMock).toHaveBeenCalledTimes(1);
      });

      expect(await blockedSave).toBe(false);
      expect(deleteRecipeDraftMock).not.toHaveBeenCalled();

      await act(async () => {
        finishFirstSave();

        expect(await firstSave).toBe(true);
        expect(await secondSave).toBe(true);
        expect(await clearRequest).toBe(true);
      });

      expect(saveRecipeDraftMock).toHaveBeenCalledTimes(2);
      expect(deleteRecipeDraftMock).toHaveBeenCalledExactlyOnceWith(DRAFT_ID);

      expect(deleteRecipeDraftMock.mock.invocationCallOrder[0]).toBeGreaterThan(
        saveRecipeDraftMock.mock.invocationCallOrder[1],
      );

      expect(result.current.draftState).toEqual({
        status: "ready",
        draftId: DRAFT_ID,
        userId: USER_ID,
        draft: null,
      });

      await act(async () => {
        expect(await result.current.saveDraft(RECIPE_FIELDS)).toBe(false);
      });

      expect(saveRecipeDraftMock).toHaveBeenCalledTimes(2);
    });

    it("clears the draft even when an earlier draft save fails", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);

      saveRecipeDraftMock.mockRejectedValueOnce(
        new Error("Unable to save draft."),
      );

      const { result } = renderHook(() => useRecipeDraft());

      await waitFor(() => {
        expect(result.current.draftState.status).toBe("ready");
      });

      let saveRequest!: Promise<boolean>;
      let clearRequest!: Promise<boolean>;

      act(() => {
        saveRequest = result.current.saveDraft(RECIPE_FIELDS);
        clearRequest = result.current.clearDraft();
      });

      await act(async () => {
        expect(await saveRequest).toBe(false);
        expect(await clearRequest).toBe(true);
      });

      expect(deleteRecipeDraftMock).toHaveBeenCalledExactlyOnceWith(DRAFT_ID);
      expect(result.current.draftSaveError).toBeNull();
    });

    it("prevents clearing the draft after the signed-in account changes", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);

      getUserMock.mockResolvedValue({
        data: { user: { id: USER_ID } },
        error: null,
      });

      const { result } = renderHook(() => useRecipeDraft());

      await waitFor(() => {
        expect(result.current.draftState.status).toBe("ready");
      });

      getUserMock.mockResolvedValue({
        data: { user: { id: OTHER_USER_ID } },
        error: null,
      });

      await act(async () => {
        expect(await result.current.clearDraft()).toBe(false);
      });

      expect(deleteRecipeDraftMock).not.toHaveBeenCalled();
    });

    it("prevents clearing a draft belonging to another account", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);

      const { result } = renderHook(() => useRecipeDraft());

      await waitFor(() => {
        expect(result.current.draftState.status).toBe("ready");
      });

      loadRecipeDraftMock.mockResolvedValueOnce({
        status: "account-mismatch",
      });

      await act(async () => {
        expect(await result.current.clearDraft()).toBe(false);
      });

      expect(deleteRecipeDraftMock).not.toHaveBeenCalled();
    });

    it("reports a failed cleanup and prevents the completed form from saving again", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);

      const draft = createTestDraft();

      loadRecipeDraftMock.mockResolvedValue({
        status: "restored",
        draft,
      });

      deleteRecipeDraftMock.mockRejectedValueOnce(
        new Error("Unable to delete draft."),
      );

      const { result } = renderHook(() => useRecipeDraft());

      await waitFor(() => {
        expect(result.current.draftState.status).toBe("ready");
      });

      await act(async () => {
        expect(await result.current.clearDraft()).toBe(false);
        expect(await result.current.saveDraft(RECIPE_FIELDS)).toBe(false);
      });

      expect(deleteRecipeDraftMock).toHaveBeenCalledTimes(1);
      expect(saveRecipeDraftMock).not.toHaveBeenCalled();

      expect(result.current.draftState).toEqual({
        status: "ready",
        draftId: DRAFT_ID,
        userId: null,
        draft,
      });
    });

    it("loads a new empty draft when the form reopens during cleanup", async () => {
      const draft = createTestDraft();

      loadRecipeDraftMock.mockResolvedValue({
        status: "restored",
        draft,
      });

      let finishDraftDeletion: () => void = () => undefined;

      deleteRecipeDraftMock.mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            finishDraftDeletion = () => {
              getOrCreateRecipeDraftIdMock.mockReturnValue(NEW_DRAFT_ID);

              loadRecipeDraftMock.mockResolvedValue({
                status: "missing",
              });

              resolve();
            };
          }),
      );

      const { result } = renderHook(() => useRecipeDraft());

      await waitFor(() => {
        expect(result.current.draftState.status).toBe("ready");
      });

      let clearRequest!: Promise<boolean>;

      act(() => {
        clearRequest = result.current.clearDraft();
      });

      await waitFor(() => {
        expect(deleteRecipeDraftMock).toHaveBeenCalledWith(DRAFT_ID);
      });

      const reopenedForm = renderHook(() => useRecipeDraft());

      await waitFor(() => {
        expect(getOrCreateRecipeDraftIdMock).toHaveBeenCalledTimes(2);
      });

      expect(reopenedForm.result.current.draftState.status).toBe("loading");

      await act(async () => {
        finishDraftDeletion();

        expect(await clearRequest).toBe(true);
      });

      await waitFor(() => {
        expect(reopenedForm.result.current.draftState).toEqual({
          status: "ready",
          draftId: NEW_DRAFT_ID,
          userId: null,
          draft: null,
        });
      });

      expect(loadRecipeDraftMock).toHaveBeenLastCalledWith(NEW_DRAFT_ID, null);
    });
  });
});
