/**
 * À La Carte's recipe save failure tests.
 * Checks that failed saves can be retried without losing recipe information.
 */

import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { createRecipeDraftPhoto } from "@/lib/recipes/recipeDraft";

import {
  alertMock,
  clearDraftMock,
  createRecipeMock,
  createTestDraft,
  fillRequiredRecipeFields,
  linkPhotoMock,
  pushMock,
  renderRecipeForm,
  saveDraftMock,
  setRestoredDraft,
  signInWithOAuthMock,
  updateRecipeMock,
  uploadPhotoMock,
  useRecipeDraftMock,
} from "./helpers/createRecipeFormTestUtils";

describe("CreateRecipeForm", () => {
  describe("Save failures", () => {
    it("allows retrying when recipe creation fails", async () => {
      setRestoredDraft(createTestDraft());

      createRecipeMock.mockResolvedValueOnce({
        data: null,
        error: {
          message: "Unable to save recipe.",
        },
      });

      renderRecipeForm();

      const saveButton = await screen.findByRole("button", {
        name: "Save Recipe",
      });

      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(alertMock).toHaveBeenCalledWith(
          "Failed to save recipe: Unable to save recipe.",
        );

        expect(saveButton).toBeEnabled();
      });

      expect(createRecipeMock).toHaveBeenCalledTimes(1);
      expect(clearDraftMock).not.toHaveBeenCalled();
      expect(pushMock).not.toHaveBeenCalled();

      expect(screen.getByRole("textbox", { name: "Recipe Title" })).toHaveValue(
        "Homemade Pasta",
      );

      expect(
        screen.getByRole("textbox", { name: "Recipe Title" }),
      ).toBeDisabled();

      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(pushMock).toHaveBeenCalledWith("/recipes/recipe-1");
      });

      expect(createRecipeMock).toHaveBeenCalledTimes(2);

      expect(createRecipeMock.mock.calls[1]).toEqual(
        createRecipeMock.mock.calls[0],
      );

      expect(clearDraftMock).toHaveBeenCalledTimes(1);
      expect(pushMock).toHaveBeenCalledTimes(1);
      expect(saveButton).toBeDisabled();
    });

    it("reuses the saved recipe and uploaded photo when retrying a failed save", async () => {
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

      linkPhotoMock.mockResolvedValueOnce({
        error: {
          message: "Unable to link photo.",
        },
      });

      renderRecipeForm();

      const saveButton = await screen.findByRole("button", {
        name: "Save Recipe",
      });

      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(alertMock).toHaveBeenCalledWith(
          "Recipe saved, but photo upload failed: Unable to upload photo.",
        );

        expect(saveButton).toBeEnabled();
      });

      expect(createRecipeMock).toHaveBeenCalledTimes(1);
      expect(uploadPhotoMock).toHaveBeenCalledTimes(1);
      expect(updateRecipeMock).not.toHaveBeenCalled();
      expect(clearDraftMock).not.toHaveBeenCalled();
      expect(pushMock).not.toHaveBeenCalled();

      expect(
        screen.getByRole("textbox", { name: "Recipe Title" }),
      ).toBeDisabled();

      expect(screen.getByLabelText("Servings")).toBeDisabled();

      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(alertMock).toHaveBeenCalledWith(
          "Photo uploaded, but failed to link it to the recipe: Unable to link photo.",
        );

        expect(saveButton).toBeEnabled();
      });

      expect(createRecipeMock).toHaveBeenCalledTimes(1);
      expect(uploadPhotoMock).toHaveBeenCalledTimes(2);
      expect(linkPhotoMock).toHaveBeenCalledTimes(1);
      expect(clearDraftMock).not.toHaveBeenCalled();
      expect(pushMock).not.toHaveBeenCalled();

      const uploadedPhotoPath = uploadPhotoMock.mock.calls[1][0];

      expect(updateRecipeMock).toHaveBeenLastCalledWith({
        image_url: uploadedPhotoPath,
      });

      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(pushMock).toHaveBeenCalledWith("/recipes/recipe-1");
      });

      expect(createRecipeMock).toHaveBeenCalledTimes(1);
      expect(uploadPhotoMock).toHaveBeenCalledTimes(2);
      expect(linkPhotoMock).toHaveBeenCalledTimes(2);

      expect(updateRecipeMock).toHaveBeenLastCalledWith({
        image_url: uploadedPhotoPath,
      });

      expect(clearDraftMock).toHaveBeenCalledTimes(1);
      expect(pushMock).toHaveBeenCalledTimes(1);
      expect(saveButton).toBeDisabled();
    });

    it("does not create a recipe when draft storage is unavailable", async () => {
      useRecipeDraftMock.mockReturnValue({
        draftState: {
          status: "unavailable",
          message: "Your recipe draft could not be loaded.",
        },
        draftSaveError: null,
        saveDraft: saveDraftMock,
      });

      renderRecipeForm();

      await fillRequiredRecipeFields();

      const saveButton = screen.getByRole("button", {
        name: "Save Recipe",
      });

      await waitFor(() => {
        expect(saveButton).toBeEnabled();
      });

      fireEvent.click(saveButton);

      expect(
        await screen.findByText(
          "Your recipe draft must be saved before you can create a recipe.",
        ),
      ).toBeInTheDocument();

      expect(createRecipeMock).not.toHaveBeenCalled();
      expect(pushMock).not.toHaveBeenCalled();
      expect(signInWithOAuthMock).not.toHaveBeenCalled();
      expect(saveDraftMock).not.toHaveBeenCalled();
      expect(clearDraftMock).not.toHaveBeenCalled();
    });

    it("keeps the form editable when the submitted draft cannot be saved", async () => {
      setRestoredDraft(createTestDraft());

      saveDraftMock.mockResolvedValueOnce(false);

      renderRecipeForm();

      fireEvent.click(
        await screen.findByRole("button", { name: "Save Recipe" }),
      );

      expect(
        await screen.findByText(
          "Your recipe draft could not be saved. Keep this form open and try again.",
        ),
      ).toBeInTheDocument();

      expect(createRecipeMock).not.toHaveBeenCalled();
      expect(clearDraftMock).not.toHaveBeenCalled();

      expect(
        screen.getByRole("textbox", { name: "Recipe Title" }),
      ).toBeEnabled();

      fireEvent.click(screen.getByRole("button", { name: "Save Recipe" }));

      await waitFor(() => {
        expect(pushMock).toHaveBeenCalledWith("/recipes/recipe-1");
      });
    });

    it("allows editing after the database rejects the recipe information", async () => {
      setRestoredDraft(createTestDraft());

      createRecipeMock.mockResolvedValueOnce({
        data: null,
        error: {
          code: "P0001",
          message: "Invalid ingredient data",
        },
      });

      renderRecipeForm();

      fireEvent.click(
        await screen.findByRole("button", { name: "Save Recipe" }),
      );

      await waitFor(() => {
        expect(
          screen.getByRole("textbox", { name: "Recipe Title" }),
        ).toBeEnabled();

        expect(saveDraftMock).toHaveBeenLastCalledWith(
          expect.objectContaining({ title: "Homemade Pasta" }),
          { releaseSubmission: true },
        );
      });

      expect(clearDraftMock).not.toHaveBeenCalled();
    });
  });
});
