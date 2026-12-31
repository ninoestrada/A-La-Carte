/**
 * À La Carte's recipe save recovery tests.
 * Checks that interrupted saves can finish after reopening the form.
 */

import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { createRecipeDraftPhoto } from "@/lib/recipes/recipeDraft";

import {
  alertMock,
  clearDraftMock,
  createRecipeMock,
  createTestDraft,
  DRAFT_ID,
  findSavedRecipeMock,
  linkPhotoMock,
  pushMock,
  renderRecipeForm,
  saveDraftMock,
  setRestoredDraft,
  updateRecipeMock,
  uploadPhotoMock,
} from "./helpers/createRecipeFormTestUtils";

describe("CreateRecipeForm", () => {
  describe("Recipe recovery", () => {
    it("finishes saving the existing recipe after reopening the form following a failed photo upload", async () => {
      const photo = new File(["recipe photo"], "pasta.png", {
        type: "image/png",
      });

      setRestoredDraft(
        createTestDraft({
          photo: createRecipeDraftPhoto(photo),
        }),
      );

      uploadPhotoMock.mockResolvedValueOnce({
        error: {
          message: "Unable to upload photo.",
        },
      });

      const firstForm = renderRecipeForm();

      const firstSaveButton = await screen.findByRole("button", {
        name: "Save Recipe",
      });

      fireEvent.click(firstSaveButton);

      await waitFor(() => {
        expect(alertMock).toHaveBeenCalledWith(
          "Recipe saved, but photo upload failed: Unable to upload photo.",
        );

        expect(firstSaveButton).toBeEnabled();
      });

      expect(createRecipeMock).toHaveBeenCalledTimes(1);
      expect(clearDraftMock).not.toHaveBeenCalled();

      const submittedFields = saveDraftMock.mock.calls[0][0];

      firstForm.unmount();

      setRestoredDraft(createTestDraft(submittedFields));

      findSavedRecipeMock.mockResolvedValueOnce({
        data: {
          id: "recipe-1",
          image_url: null,
        },
        error: null,
      });

      renderRecipeForm();

      const saveButton = await screen.findByRole("button", {
        name: "Save Recipe",
      });

      expect(
        screen.getByRole("textbox", { name: "Recipe Title" }),
      ).toBeDisabled();

      expect(
        screen.getByText(
          "This recipe has already been created. Click Save Recipe to finish saving it.",
        ),
      ).toBeInTheDocument();

      expect(saveButton).toBeEnabled();

      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(pushMock).toHaveBeenCalledExactlyOnceWith("/recipes/recipe-1");
      });

      expect(createRecipeMock).toHaveBeenCalledTimes(1);
      expect(uploadPhotoMock).toHaveBeenCalledTimes(2);
      expect(linkPhotoMock).toHaveBeenCalledTimes(1);
      expect(clearDraftMock).toHaveBeenCalledTimes(1);
      expect(saveButton).toBeDisabled();
    });

    it("uses the same creation request after reopening the form when the first response was lost", async () => {
      setRestoredDraft(createTestDraft());

      createRecipeMock.mockResolvedValueOnce({
        data: null,
        error: {
          message: "Connection interrupted.",
        },
      });

      const firstForm = renderRecipeForm();

      const firstSaveButton = await screen.findByRole("button", {
        name: "Save Recipe",
      });

      fireEvent.click(firstSaveButton);

      await waitFor(() => {
        expect(alertMock).toHaveBeenCalledWith(
          "Failed to save recipe: Connection interrupted.",
        );

        expect(firstSaveButton).toBeEnabled();
      });

      expect(createRecipeMock).toHaveBeenCalledWith(
        "create_recipe_once",
        expect.objectContaining({
          p_creation_request_id: DRAFT_ID,
        }),
      );

      expect(clearDraftMock).not.toHaveBeenCalled();

      expect(
        screen.getByRole("textbox", { name: "Recipe Title" }),
      ).toBeDisabled();

      expect(saveDraftMock).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ submissionPending: true }),
      );

      const submittedFields = saveDraftMock.mock.calls[0][0];

      firstForm.unmount();

      setRestoredDraft(createTestDraft(submittedFields));

      createRecipeMock.mockResolvedValueOnce({
        data: {
          recipeId: "recipe-1",
          wasCreated: false,
          imageUrl: null,
        },
        error: null,
      });

      renderRecipeForm();

      const reopenedSaveButton = await screen.findByRole("button", {
        name: "Save Recipe",
      });

      expect(
        screen.getByRole("textbox", { name: "Recipe Title" }),
      ).toBeDisabled();

      expect(
        screen.getByText(
          "Your recipe save is unfinished. Click Save Recipe to try again.",
        ),
      ).toBeInTheDocument();

      fireEvent.click(reopenedSaveButton);

      await waitFor(() => {
        expect(pushMock).toHaveBeenCalledExactlyOnceWith("/recipes/recipe-1");
      });

      expect(createRecipeMock).toHaveBeenCalledTimes(2);

      expect(createRecipeMock.mock.calls[1]).toEqual(
        createRecipeMock.mock.calls[0],
      );

      expect(saveDraftMock).toHaveBeenCalledTimes(1);

      expect(createRecipeMock).toHaveBeenNthCalledWith(
        2,
        "create_recipe_once",
        expect.objectContaining({
          p_creation_request_id: DRAFT_ID,
        }),
      );

      expect(alertMock).toHaveBeenCalledWith(
        "This recipe was already created. Its saved details will not be changed. Any unfinished photo save will continue.",
      );

      expect(clearDraftMock).toHaveBeenCalledTimes(1);
    });

    it("does not create another recipe or upload another photo when reopening a draft that could not be cleared", async () => {
      const photo = new File(["recipe photo"], "pasta.png", {
        type: "image/png",
      });

      setRestoredDraft(
        createTestDraft({
          photo: createRecipeDraftPhoto(photo),
        }),
      );

      clearDraftMock.mockResolvedValueOnce(false);

      const firstForm = renderRecipeForm();

      fireEvent.click(
        await screen.findByRole("button", {
          name: "Save Recipe",
        }),
      );

      await waitFor(() => {
        expect(pushMock).toHaveBeenCalledWith("/recipes/recipe-1");
      });

      expect(createRecipeMock).toHaveBeenCalledTimes(1);
      expect(uploadPhotoMock).toHaveBeenCalledTimes(1);
      expect(linkPhotoMock).toHaveBeenCalledTimes(1);
      expect(clearDraftMock).toHaveBeenCalledTimes(1);

      const uploadedPhotoPath = updateRecipeMock.mock.calls[0][0].image_url;
      const submittedFields = saveDraftMock.mock.calls[0][0];

      firstForm.unmount();

      setRestoredDraft(createTestDraft(submittedFields));

      findSavedRecipeMock.mockResolvedValueOnce({
        data: {
          id: "recipe-1",
          image_url: uploadedPhotoPath,
        },
        error: null,
      });

      renderRecipeForm();

      const saveButton = await screen.findByRole("button", {
        name: "Save Recipe",
      });

      expect(
        screen.getByRole("textbox", { name: "Recipe Title" }),
      ).toBeDisabled();

      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(pushMock).toHaveBeenCalledTimes(2);
      });

      expect(pushMock).toHaveBeenLastCalledWith("/recipes/recipe-1");

      expect(createRecipeMock).toHaveBeenCalledTimes(1);
      expect(uploadPhotoMock).toHaveBeenCalledTimes(1);
      expect(linkPhotoMock).toHaveBeenCalledTimes(1);
      expect(clearDraftMock).toHaveBeenCalledTimes(2);
      expect(saveButton).toBeDisabled();
    });
  });
});
