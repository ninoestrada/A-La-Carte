/**
 * À La Carte's recipe draft loading tests.
 * Checks that saved recipe drafts are loaded for the correct account.
 */

import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  createTestDraft,
  deleteRecipeDraftMock,
  DRAFT_ID,
  getUserMock,
  loadRecipeDraftMock,
  saveRecipeDraftMock,
  USER_ID,
  useRecipeDraft,
} from "./helpers/recipeDraftTestUtils";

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
});
