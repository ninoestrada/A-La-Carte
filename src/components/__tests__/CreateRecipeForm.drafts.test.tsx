/**
 * À La Carte's recipe form draft tests.
 * Checks that unfinished recipe fields and photos are saved and loaded.
 */

import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  createObjectURLMock,
  createRecipeMock,
  createTestDraft,
  DRAFT_ID,
  fillRequiredRecipeFields,
  renderRecipeForm,
  revokeObjectURLMock,
  saveDraftMock,
  setRestoredDraft,
  useRecipeDraftMock,
  USER_ID,
} from "./helpers/createRecipeFormTestUtils";

describe("CreateRecipeForm", () => {
  describe("Draft restoration", () => {
    it("prevents editing while a draft is loading", () => {
      useRecipeDraftMock.mockReturnValue({
        draftState: { status: "loading" },
        draftSaveError: null,
        saveDraft: saveDraftMock,
      });

      renderRecipeForm();

      expect(screen.getByText("Loading recipe draft...")).toBeInTheDocument();

      expect(
        screen.queryByRole("textbox", { name: "Recipe Title" }),
      ).not.toBeInTheDocument();

      expect(saveDraftMock).not.toHaveBeenCalled();
    });

    it("restores all saved recipe information", async () => {
      setRestoredDraft(
        createTestDraft({
          ingredients: [
            { name: "Flour", quantity: "2", unit: "cups" },
            { name: "Eggs", quantity: "3", unit: "" },
          ],
          instructions: ["Mix the ingredients.", "Knead the dough."],
        }),
      );

      renderRecipeForm();

      expect(
        await screen.findByRole("textbox", { name: "Recipe Title" }),
      ).toHaveValue("Homemade Pasta");

      expect(screen.getByLabelText("Cuisine")).toHaveValue("Italian");
      expect(screen.getByLabelText("Cook Time (minutes)")).toHaveValue("30");
      expect(screen.getByLabelText("Servings")).toHaveValue("4");

      expect(
        screen.getByText("Vegetarian", {
          selector: ".mantine-Pill-label",
        }),
      ).toBeInTheDocument();

      const ingredientFields = screen.getAllByRole("textbox", {
        name: "Ingredient",
      });

      const quantityFields = screen.getAllByRole("textbox", {
        name: "Quantity",
      });

      const unitFields = screen.getAllByRole("textbox", {
        name: "Unit",
      });

      expect(ingredientFields).toHaveLength(2);
      expect(quantityFields).toHaveLength(2);
      expect(unitFields).toHaveLength(2);

      expect(ingredientFields[0]).toHaveValue("Flour");
      expect(quantityFields[0]).toHaveValue("2");
      expect(unitFields[0]).toHaveValue("cups");

      expect(ingredientFields[1]).toHaveValue("Eggs");
      expect(quantityFields[1]).toHaveValue("3");
      expect(unitFields[1]).toHaveValue("");

      expect(screen.getByRole("textbox", { name: "Step 1" })).toHaveValue(
        "Mix the ingredients.",
      );

      expect(screen.getByRole("textbox", { name: "Step 2" })).toHaveValue(
        "Knead the dough.",
      );

      expect(saveDraftMock).not.toHaveBeenCalled();
    });

    it("restores a saved recipe photo and displays its preview", async () => {
      setRestoredDraft(
        createTestDraft({
          photo: {
            blob: new Blob(["recipe-photo"], { type: "image/png" }),
            name: "pasta.png",
            type: "image/png",
            lastModified: 123456789,
          },
        }),
      );

      const { unmount } = renderRecipeForm();

      expect(
        await screen.findByRole("img", { name: "Recipe preview" }),
      ).toHaveAttribute("src", "blob:recipe-photo");

      expect(createObjectURLMock).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "pasta.png",
          type: "image/png",
          lastModified: 123456789,
        }),
      );

      unmount();

      expect(revokeObjectURLMock).toHaveBeenCalledWith("blob:recipe-photo");
    });

    it("displays a warning when a saved draft cannot be restored", async () => {
      useRecipeDraftMock.mockReturnValue({
        draftState: {
          status: "unavailable",
          message: "The saved recipe draft belongs to another account.",
        },
        draftSaveError: null,
        saveDraft: saveDraftMock,
      });

      renderRecipeForm();

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "The saved recipe draft belongs to another account.",
      );

      fireEvent.change(screen.getByRole("textbox", { name: "Recipe Title" }), {
        target: { value: "New Recipe" },
      });

      expect(saveDraftMock).not.toHaveBeenCalled();
    });
  });

  describe("Automatic draft saving", () => {
    it("does not automatically save an untouched empty form", async () => {
      renderRecipeForm();

      await screen.findByRole("textbox", { name: "Recipe Title" });

      expect(saveDraftMock).not.toHaveBeenCalled();
    });

    it("automatically saves changes to the recipe information", async () => {
      renderRecipeForm();

      await fillRequiredRecipeFields();

      fireEvent.change(screen.getByLabelText("Cuisine"), {
        target: { value: "Italian" },
      });

      fireEvent.change(screen.getByLabelText("Cook Time (minutes)"), {
        target: { value: "30" },
      });

      fireEvent.change(screen.getByLabelText("Servings"), {
        target: { value: "4" },
      });

      fireEvent.change(screen.getByRole("textbox", { name: "Quantity" }), {
        target: { value: "2" },
      });

      fireEvent.change(screen.getByRole("textbox", { name: "Unit" }), {
        target: { value: "cups" },
      });

      await waitFor(() => {
        expect(saveDraftMock).toHaveBeenLastCalledWith({
          title: "Homemade Pasta",
          cuisine: "Italian",
          cookTimeMinutes: 30,
          servings: 4,
          dietaryTags: [],
          ingredients: [{ name: "Pasta", quantity: "2", unit: "cups" }],
          instructions: ["Boil the pasta."],
          photo: null,
        });
      });
    });

    it("preserves restored information when a recipe field changes", async () => {
      setRestoredDraft(createTestDraft());

      renderRecipeForm();

      fireEvent.change(
        await screen.findByRole("textbox", { name: "Recipe Title" }),
        {
          target: { value: "Fresh Homemade Pasta" },
        },
      );

      await waitFor(() => {
        expect(saveDraftMock).toHaveBeenLastCalledWith({
          title: "Fresh Homemade Pasta",
          cuisine: "Italian",
          cookTimeMinutes: 30,
          servings: 4,
          dietaryTags: ["Vegetarian"],
          ingredients: [{ name: "Flour", quantity: "2", unit: "cups" }],
          instructions: ["Prepare the pasta."],
          photo: null,
        });
      });
    });

    it("saves an unfinished recipe with empty required fields", async () => {
      renderRecipeForm();

      fireEvent.change(
        await screen.findByRole("textbox", { name: "Recipe Title" }),
        {
          target: { value: "Unfinished Recipe" },
        },
      );

      await waitFor(() => {
        expect(saveDraftMock).toHaveBeenLastCalledWith(
          expect.objectContaining({
            title: "Unfinished Recipe",
            ingredients: [{ name: "", quantity: "", unit: "" }],
            instructions: [""],
          }),
        );
      });

      expect(createRecipeMock).not.toHaveBeenCalled();
    });

    it("automatically saves a selected recipe photo", async () => {
      const { container } = renderRecipeForm();

      await screen.findByRole("textbox", { name: "Recipe Title" });

      const photo = new File(["recipe-photo"], "pasta.png", {
        type: "image/png",
        lastModified: 123456789,
      });

      const photoInput =
        container.querySelector<HTMLInputElement>('input[type="file"]');

      expect(photoInput).not.toBeNull();

      fireEvent.change(photoInput!, {
        target: { files: [photo] },
      });

      await waitFor(() => {
        expect(saveDraftMock).toHaveBeenLastCalledWith(
          expect.objectContaining({
            photo: {
              blob: expect.any(Blob),
              name: "pasta.png",
              type: "image/png",
              lastModified: 123456789,
            },
          }),
        );
      });

      expect(
        await screen.findByRole("img", { name: "Recipe preview" }),
      ).toHaveAttribute("src", "blob:recipe-photo");
    });

    it("displays a warning when automatic saving fails", async () => {
      useRecipeDraftMock.mockReturnValue({
        draftState: {
          status: "ready",
          draftId: DRAFT_ID,
          userId: USER_ID,
          draft: null,
        },
        draftSaveError:
          "Your recipe draft could not be saved. Please keep this form open to avoid losing your changes.",
        saveDraft: saveDraftMock,
      });

      renderRecipeForm();

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Your recipe draft could not be saved.",
      );
    });
  });
});
