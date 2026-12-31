/**
 * À La Carte's recipe form sign-in tests.
 * Checks that recipe drafts are kept when signing in.
 */

import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  createRecipeDraftPhoto,
  restoreRecipeDraftPhoto,
} from "@/lib/recipes/recipeDraft";

import {
  clearDraftMock,
  createRecipeMock,
  createTestDraft,
  pushMock,
  renderRecipeForm,
  saveDraftMock,
  setGuestDraft,
  signInWithOAuthMock,
  useRecipeDraftMock,
} from "./helpers/createRecipeFormTestUtils";

describe("CreateRecipeForm", () => {
  describe("Sign-in before recipe creation", () => {
    it("saves the latest unfinished recipe before starting Google sign-in", async () => {
      const photo = new File(["recipe photo"], "pasta.png", {
        type: "image/png",
      });

      const draft = createTestDraft({
        userId: null,
        ingredients: [
          { name: "Flour", quantity: "2", unit: "cups" },
          { name: "", quantity: "", unit: "" },
        ],
        instructions: ["Prepare the pasta.", ""],
        photo: createRecipeDraftPhoto(photo),
      });

      setGuestDraft(draft);

      renderRecipeForm();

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

      let resolveDraftSave!: (saved: boolean) => void;

      const pendingDraftSave = new Promise<boolean>((resolve) => {
        resolveDraftSave = resolve;
      });

      saveDraftMock.mockReturnValueOnce(pendingDraftSave);

      const signInButton = screen.getByRole("button", {
        name: "Sign In to Save Recipe",
      });

      fireEvent.click(signInButton);

      expect(saveDraftMock).toHaveBeenCalledTimes(1);

      expect(saveDraftMock).toHaveBeenCalledWith({
        title: "Fresh Homemade Pasta",
        cuisine: draft.cuisine,
        cookTimeMinutes: draft.cookTimeMinutes,
        servings: draft.servings,
        dietaryTags: draft.dietaryTags,
        ingredients: draft.ingredients,
        instructions: draft.instructions,
        photo: expect.anything(),
      });

      const savedPhoto = restoreRecipeDraftPhoto(
        saveDraftMock.mock.calls[0][0].photo,
      );

      expect(savedPhoto).toMatchObject({
        name: photo.name,
        type: photo.type,
        size: photo.size,
      });

      expect(signInWithOAuthMock).not.toHaveBeenCalled();
      expect(createRecipeMock).not.toHaveBeenCalled();

      expect(titleInput).toBeDisabled();
      expect(signInButton).toBeDisabled();

      expect(
        screen.getByRole("button", { name: "+ Add Ingredient" }),
      ).toBeDisabled();

      expect(screen.getByRole("button", { name: "+ Add Step" })).toBeDisabled();

      fireEvent.click(signInButton);

      expect(saveDraftMock).toHaveBeenCalledTimes(1);

      await act(async () => {
        resolveDraftSave(true);
      });

      await waitFor(() => {
        expect(signInWithOAuthMock).toHaveBeenCalledWith({
          provider: "google",
          options: {
            redirectTo: `${window.location.origin}/auth/callback`,
          },
        });
      });

      expect(signInWithOAuthMock).toHaveBeenCalledTimes(1);
      expect(createRecipeMock).not.toHaveBeenCalled();
      expect(clearDraftMock).not.toHaveBeenCalled();
      expect(pushMock).not.toHaveBeenCalled();
    });

    it("prevents sign-in when the recipe draft cannot be saved", async () => {
      setGuestDraft(
        createTestDraft({
          userId: null,
          title: "Homemade Pasta",
        }),
      );

      saveDraftMock.mockResolvedValueOnce(false);

      renderRecipeForm();

      const signInButton = await screen.findByRole("button", {
        name: "Sign In to Save Recipe",
      });

      fireEvent.click(signInButton);

      expect(
        await screen.findByText(
          "Your recipe draft could not be saved. Please keep this form open and try again before signing in.",
        ),
      ).toBeInTheDocument();

      expect(signInWithOAuthMock).not.toHaveBeenCalled();
      expect(createRecipeMock).not.toHaveBeenCalled();

      expect(screen.getByRole("textbox", { name: "Recipe Title" })).toHaveValue(
        "Homemade Pasta",
      );

      expect(
        screen.getByRole("textbox", { name: "Recipe Title" }),
      ).toBeEnabled();

      expect(signInButton).toBeEnabled();
    });

    it("preserves the recipe and allows another attempt when sign-in fails", async () => {
      setGuestDraft(
        createTestDraft({
          userId: null,
          title: "Homemade Pasta",
        }),
      );

      signInWithOAuthMock.mockResolvedValueOnce({
        data: {
          provider: "google",
          url: null,
        },
        error: new Error("Unable to sign in."),
      });

      renderRecipeForm();

      const signInButton = await screen.findByRole("button", {
        name: "Sign In to Save Recipe",
      });

      fireEvent.click(signInButton);

      expect(
        await screen.findByText(
          "Unable to sign in. Your recipe draft is saved. Please try again.",
        ),
      ).toBeInTheDocument();

      expect(screen.getByRole("textbox", { name: "Recipe Title" })).toHaveValue(
        "Homemade Pasta",
      );

      expect(
        screen.getByRole("textbox", { name: "Recipe Title" }),
      ).toBeEnabled();

      expect(signInButton).toBeEnabled();
      expect(createRecipeMock).not.toHaveBeenCalled();

      fireEvent.click(signInButton);

      await waitFor(() => {
        expect(signInWithOAuthMock).toHaveBeenCalledTimes(2);
      });

      expect(saveDraftMock).toHaveBeenCalledTimes(2);
      expect(createRecipeMock).not.toHaveBeenCalled();
    });

    it("does not start sign-in if the form is closed while the draft is saving", async () => {
      setGuestDraft(createTestDraft({ userId: null }));

      let resolveDraftSave!: (saved: boolean) => void;

      const pendingDraftSave = new Promise<boolean>((resolve) => {
        resolveDraftSave = resolve;
      });

      saveDraftMock.mockReturnValueOnce(pendingDraftSave);

      const { unmount } = renderRecipeForm();

      fireEvent.click(
        await screen.findByRole("button", {
          name: "Sign In to Save Recipe",
        }),
      );

      expect(saveDraftMock).toHaveBeenCalledTimes(1);
      expect(signInWithOAuthMock).not.toHaveBeenCalled();

      unmount();

      await act(async () => {
        resolveDraftSave(true);
      });

      expect(signInWithOAuthMock).not.toHaveBeenCalled();
      expect(createRecipeMock).not.toHaveBeenCalled();
    });

    it("prevents guest sign-in when draft storage is unavailable", async () => {
      setGuestDraft();

      useRecipeDraftMock.mockReturnValue({
        draftState: {
          status: "unavailable",
          message: "Your recipe draft could not be loaded.",
        },
        draftSaveError: null,
        saveDraft: saveDraftMock,
      });

      renderRecipeForm();

      const signInButton = await screen.findByRole("button", {
        name: "Sign In to Save Recipe",
      });

      fireEvent.click(signInButton);

      expect(
        await screen.findByText(
          "Your recipe draft could not be saved. Please keep this form open and try again before signing in.",
        ),
      ).toBeInTheDocument();

      expect(signInWithOAuthMock).not.toHaveBeenCalled();
      expect(createRecipeMock).not.toHaveBeenCalled();
      expect(saveDraftMock).not.toHaveBeenCalled();
    });
  });
});
