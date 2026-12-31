/**
 * À La Carte's recipe form validation tests.
 * Checks serving size validation and submission.
 */

import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  clearDraftMock,
  createRecipeMock,
  DRAFT_ID,
  fillRequiredRecipeFields,
  pushMock,
  renderRecipeForm,
} from "./helpers/createRecipeFormTestUtils";

describe("CreateRecipeForm", () => {
  describe("Serving sizes", () => {
    it("saves a recipe with a serving size", async () => {
      renderRecipeForm();
      await fillRequiredRecipeFields();

      fireEvent.change(screen.getByLabelText("Servings"), {
        target: { value: "4" },
      });

      fireEvent.click(screen.getByRole("button", { name: "Save Recipe" }));

      await waitFor(() => {
        expect(createRecipeMock).toHaveBeenCalledWith(
          "create_recipe_once",
          expect.objectContaining({
            p_creation_request_id: DRAFT_ID,
            p_servings: 4,
          }),
        );
      });

      await waitFor(() => {
        expect(pushMock).toHaveBeenCalledWith("/recipes/recipe-1");
      });
    });

    it("saves a recipe without a serving size", async () => {
      renderRecipeForm();
      await fillRequiredRecipeFields();

      fireEvent.click(screen.getByRole("button", { name: "Save Recipe" }));

      await waitFor(() => {
        expect(createRecipeMock).toHaveBeenCalledWith(
          "create_recipe_once",
          expect.objectContaining({
            p_creation_request_id: DRAFT_ID,
            p_servings: null,
          }),
        );
      });

      await waitFor(() => {
        expect(pushMock).toHaveBeenCalledWith("/recipes/recipe-1");
      });
    });

    it("prevents saving a recipe with an invalid serving size", async () => {
      renderRecipeForm();
      await fillRequiredRecipeFields();

      fireEvent.change(screen.getByLabelText("Servings"), {
        target: { value: "0" },
      });

      fireEvent.click(screen.getByRole("button", { name: "Save Recipe" }));

      expect(
        screen.getByText("Servings must be a valid positive whole number"),
      ).toBeInTheDocument();

      expect(createRecipeMock).not.toHaveBeenCalled();
      expect(clearDraftMock).not.toHaveBeenCalled();
    });
  });
});
