/**
 * À La Carte's recipe creation form tests.
 * Checks that serving sizes are optional, valid, and saved with the recipe.
 */

import { MantineProvider } from "@mantine/core";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import CreateRecipeForm from "../CreateRecipeForm";

const { getUserMock, createRecipeMock, pushMock } = vi.hoisted(() => ({
  getUserMock: vi.fn(),
  createRecipeMock: vi.fn(),
  pushMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
  }),
}));

vi.mock("@/lib/fonts", () => ({
  cormorant: { className: "cormorant" },
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getUser: getUserMock,
    },
    rpc: createRecipeMock,
  }),
}));

beforeEach(() => {
  vi.resetAllMocks();

  vi.stubGlobal(
    "ResizeObserver",
    class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );

  getUserMock.mockResolvedValue({
    data: {
      user: { id: "user-1" },
    },
    error: null,
  });

  createRecipeMock.mockResolvedValue({
    data: "recipe-1",
    error: null,
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/**
 * Displays the recipe creation form for testing.
 */
function renderRecipeForm() {
  return render(
    <MantineProvider env="test">
      <CreateRecipeForm />
    </MantineProvider>,
  );
}

/**
 * Fills in the required fields so the recipe can be saved.
 */
function fillRequiredRecipeFields() {
  fireEvent.change(screen.getByRole("textbox", { name: "Recipe Title" }), {
    target: { value: "Homemade Pasta" },
  });

  fireEvent.change(screen.getByRole("textbox", { name: "Ingredient" }), {
    target: { value: "Pasta" },
  });

  fireEvent.change(screen.getByRole("textbox", { name: "Step 1" }), {
    target: { value: "Boil the pasta." },
  });
}

describe("CreateRecipeForm", () => {
  describe("Serving sizes", () => {
    it("saves a recipe with a serving size", async () => {
      renderRecipeForm();
      fillRequiredRecipeFields();

      fireEvent.change(screen.getByLabelText("Servings"), {
        target: { value: "4" },
      });

      fireEvent.click(screen.getByRole("button", { name: "Save Recipe" }));

      await waitFor(() => {
        expect(createRecipeMock).toHaveBeenCalledWith(
          "create_recipe",
          expect.objectContaining({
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
      fillRequiredRecipeFields();

      fireEvent.click(screen.getByRole("button", { name: "Save Recipe" }));

      await waitFor(() => {
        expect(createRecipeMock).toHaveBeenCalledWith(
          "create_recipe",
          expect.objectContaining({
            p_servings: null,
          }),
        );
      });

      await waitFor(() => {
        expect(pushMock).toHaveBeenCalledWith("/recipes/recipe-1");
      });
    });

    it("prevents saving a recipe with an invalid serving size", () => {
      renderRecipeForm();
      fillRequiredRecipeFields();

      fireEvent.change(screen.getByLabelText("Servings"), {
        target: { value: "0" },
      });

      fireEvent.click(screen.getByRole("button", { name: "Save Recipe" }));

      expect(
        screen.getByText("Servings must be a valid positive whole number"),
      ).toBeInTheDocument();

      expect(createRecipeMock).not.toHaveBeenCalled();
    });
  });
});
