/**
 * À La Carte's recipe draft saving tests.
 * Checks that recipe changes are saved in order and failed saves can be retried.
 */

import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  DRAFT_ID,
  getUserMock,
  OTHER_USER_ID,
  RECIPE_FIELDS,
  saveRecipeDraftMock,
  USER_ID,
  useRecipeDraft,
} from "./helpers/recipeDraftTestUtils";

describe("useRecipeDraft", () => {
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
});
