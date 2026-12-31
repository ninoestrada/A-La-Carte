/**
 * À La Carte's recipe draft clearing tests.
 * Checks that completed recipe drafts are cleared safely.
 */

import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  createTestDraft,
  deleteRecipeDraftMock,
  DRAFT_ID,
  getOrCreateRecipeDraftIdMock,
  getUserMock,
  loadRecipeDraftMock,
  NEW_DRAFT_ID,
  OTHER_USER_ID,
  RECIPE_FIELDS,
  saveRecipeDraftMock,
  USER_ID,
  useRecipeDraft,
} from "./helpers/recipeDraftTestUtils";

describe("useRecipeDraft", () => {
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
