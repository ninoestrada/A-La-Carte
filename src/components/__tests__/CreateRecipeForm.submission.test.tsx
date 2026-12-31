/**
 * À La Carte's recipe submission tests.
 * Checks recipe creation, repeated submissions, and draft cleanup.
 */

import { MantineProvider } from "@mantine/core";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  CreateRecipeForm,
  alertMock,
  clearDraftMock,
  createRecipeMock,
  createTestDraft,
  getUserMock,
  pushMock,
  renderRecipeForm,
  saveDraftMock,
  setRestoredDraft,
} from "./helpers/createRecipeFormTestUtils";

describe("CreateRecipeForm", () => {
  describe("Recipe submission", () => {
    it("prevents duplicate submissions while saving and after a successful save", async () => {
      setRestoredDraft(createTestDraft());

      let resolveRecipeSave!: (result: {
        data: {
          recipeId: string;
          wasCreated: boolean;
          imageUrl: string | null;
        };
        error: null;
      }) => void;

      const pendingRecipeSave = new Promise<{
        data: {
          recipeId: string;
          wasCreated: boolean;
          imageUrl: string | null;
        };
        error: null;
      }>((resolve) => {
        resolveRecipeSave = resolve;
      });

      createRecipeMock.mockReturnValueOnce(pendingRecipeSave);

      renderRecipeForm();

      const saveButton = await screen.findByRole("button", {
        name: "Save Recipe",
      });

      await waitFor(() => {
        expect(saveButton).toBeEnabled();
      });

      getUserMock.mockClear();

      act(() => {
        fireEvent.click(saveButton);
        fireEvent.click(saveButton);
      });

      await waitFor(() => {
        expect(createRecipeMock).toHaveBeenCalledTimes(1);
      });

      expect(getUserMock).toHaveBeenCalledTimes(1);
      expect(saveButton).toBeDisabled();

      expect(
        screen.getByRole("textbox", { name: "Recipe Title" }),
      ).toBeDisabled();

      expect(screen.getByLabelText("Cuisine")).toBeDisabled();
      expect(screen.getByLabelText("Cook Time (minutes)")).toBeDisabled();
      expect(screen.getByLabelText("Servings")).toBeDisabled();

      expect(
        screen.getByRole("textbox", { name: "Ingredient" }),
      ).toBeDisabled();

      expect(screen.getByRole("textbox", { name: "Step 1" })).toBeDisabled();

      expect(
        screen.getByRole("button", { name: "+ Add Ingredient" }),
      ).toBeDisabled();

      expect(screen.getByRole("button", { name: "+ Add Step" })).toBeDisabled();

      fireEvent.click(saveButton);

      expect(createRecipeMock).toHaveBeenCalledTimes(1);
      expect(clearDraftMock).not.toHaveBeenCalled();
      expect(pushMock).not.toHaveBeenCalled();

      await act(async () => {
        resolveRecipeSave({
          data: {
            recipeId: "recipe-1",
            wasCreated: true,
            imageUrl: null,
          },
          error: null,
        });
      });

      await waitFor(() => {
        expect(pushMock).toHaveBeenCalledWith("/recipes/recipe-1");
      });

      expect(saveButton).toBeDisabled();

      fireEvent.click(saveButton);

      expect(createRecipeMock).toHaveBeenCalledTimes(1);
      expect(clearDraftMock).toHaveBeenCalledTimes(1);
      expect(pushMock).toHaveBeenCalledTimes(1);
    });

    it("waits for the draft to be cleared before completing a successful save", async () => {
      setRestoredDraft(createTestDraft());

      const onSuccess = vi.fn();

      let resolveDraftClear!: (cleared: boolean) => void;

      const pendingDraftClear = new Promise<boolean>((resolve) => {
        resolveDraftClear = resolve;
      });

      clearDraftMock.mockReturnValueOnce(pendingDraftClear);

      render(
        <MantineProvider env="test">
          <CreateRecipeForm embedded onSuccess={onSuccess} />
        </MantineProvider>,
      );

      const titleInput = await screen.findByRole("textbox", {
        name: "Recipe Title",
      });

      fireEvent.change(titleInput, {
        target: { value: "Fresh Homemade Pasta" },
      });

      await waitFor(() => {
        expect(saveDraftMock).toHaveBeenCalled();
      });

      saveDraftMock.mockClear();

      const saveButton = screen.getByRole("button", {
        name: "Save Recipe",
      });

      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(clearDraftMock).toHaveBeenCalledTimes(1);
      });

      expect(createRecipeMock).toHaveBeenCalledTimes(1);
      expect(onSuccess).not.toHaveBeenCalled();
      expect(pushMock).not.toHaveBeenCalled();
      expect(saveButton).toBeDisabled();
      expect(titleInput).toBeDisabled();

      expect(clearDraftMock.mock.invocationCallOrder[0]).toBeGreaterThan(
        createRecipeMock.mock.invocationCallOrder[0],
      );

      await act(async () => {
        resolveDraftClear(true);
      });

      await waitFor(() => {
        expect(onSuccess).toHaveBeenCalledExactlyOnceWith("recipe-1");
      });

      expect(saveDraftMock).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          title: "Fresh Homemade Pasta",
          submissionPending: true,
        }),
      );

      expect(clearDraftMock).toHaveBeenCalledTimes(1);
      expect(pushMock).not.toHaveBeenCalled();
    });

    it("completes a successful recipe save even when draft cleanup fails", async () => {
      setRestoredDraft(createTestDraft());

      clearDraftMock.mockResolvedValueOnce(false);

      renderRecipeForm();

      const saveButton = await screen.findByRole("button", {
        name: "Save Recipe",
      });

      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(pushMock).toHaveBeenCalledWith("/recipes/recipe-1");
      });

      expect(alertMock).toHaveBeenCalledWith(
        "Your recipe was saved, but its draft could not be cleared. You can reopen the form to finish clearing the draft.",
      );

      expect(createRecipeMock).toHaveBeenCalledTimes(1);
      expect(clearDraftMock).toHaveBeenCalledTimes(1);
      expect(saveButton).toBeDisabled();

      fireEvent.click(saveButton);

      expect(createRecipeMock).toHaveBeenCalledTimes(1);
      expect(pushMock).toHaveBeenCalledTimes(1);
    });

    it("saves the submitted draft before creating the recipe", async () => {
      setRestoredDraft(createTestDraft());

      let finishDraftSave!: (saved: boolean) => void;

      saveDraftMock.mockReturnValueOnce(
        new Promise<boolean>((resolve) => {
          finishDraftSave = resolve;
        }),
      );

      renderRecipeForm();

      fireEvent.click(
        await screen.findByRole("button", { name: "Save Recipe" }),
      );

      await waitFor(() => {
        expect(saveDraftMock).toHaveBeenCalledExactlyOnceWith(
          expect.objectContaining({
            title: "Homemade Pasta",
            submissionPending: true,
          }),
        );
      });

      expect(createRecipeMock).not.toHaveBeenCalled();

      expect(
        screen.getByRole("textbox", { name: "Recipe Title" }),
      ).toBeDisabled();

      await act(async () => {
        finishDraftSave(true);
      });

      await waitFor(() => {
        expect(pushMock).toHaveBeenCalledWith("/recipes/recipe-1");
      });
    });
  });
});
