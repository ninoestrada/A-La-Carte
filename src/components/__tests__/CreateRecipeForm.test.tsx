/**
 * À La Carte's recipe creation form tests.
 * Checks recipe validation, draft restoration, automatic saving, and recipe submission.
 */

import { MantineProvider } from "@mantine/core";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { RecipeDraft } from "@/lib/recipes/recipeDraft";

import CreateRecipeForm from "../CreateRecipeForm";

const {
  createRecipeMock,
  getUserMock,
  pushMock,
  saveDraftMock,
  useRecipeDraftMock,
} = vi.hoisted(() => ({
  createRecipeMock: vi.fn(),
  getUserMock: vi.fn(),
  pushMock: vi.fn(),
  saveDraftMock: vi.fn(),
  useRecipeDraftMock: vi.fn(),
}));

const DRAFT_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "33333333-3333-4333-8333-333333333333";

const createObjectURLMock = vi.fn();
const revokeObjectURLMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
  }),
}));

vi.mock("@/hooks/useRecipeDraft", () => ({
  useRecipeDraft: useRecipeDraftMock,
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

  createObjectURLMock.mockReturnValue("blob:recipe-photo");

  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = createObjectURLMock;
      static revokeObjectURL = revokeObjectURLMock;
    },
  );

  getUserMock.mockResolvedValue({
    data: {
      user: { id: USER_ID },
    },
    error: null,
  });

  createRecipeMock.mockResolvedValue({
    data: "recipe-1",
    error: null,
  });

  saveDraftMock.mockResolvedValue(true);

  useRecipeDraftMock.mockReturnValue({
    draftState: {
      status: "ready",
      draftId: DRAFT_ID,
      userId: USER_ID,
      draft: null,
    },
    draftSaveError: null,
    saveDraft: saveDraftMock,
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/**
 * Creates a saved recipe draft for testing.
 *
 * @param overrides - Optional changes to the saved recipe information.
 * @returns The saved recipe draft.
 */
function createTestDraft(overrides: Partial<RecipeDraft> = {}): RecipeDraft {
  return {
    id: DRAFT_ID,
    version: 1,
    updatedAt: Date.now(),
    userId: USER_ID,
    title: "Homemade Pasta",
    cuisine: "Italian",
    cookTimeMinutes: 30,
    servings: 4,
    dietaryTags: ["Vegetarian"],
    ingredients: [{ name: "Flour", quantity: "2", unit: "cups" }],
    instructions: ["Prepare the pasta."],
    photo: null,
    ...overrides,
  };
}

/**
 * Sets the recipe draft returned to the form.
 *
 * @param draft - The saved recipe draft.
 */
function setRestoredDraft(draft: RecipeDraft) {
  useRecipeDraftMock.mockReturnValue({
    draftState: {
      status: "ready",
      draftId: DRAFT_ID,
      userId: USER_ID,
      draft,
    },
    draftSaveError: null,
    saveDraft: saveDraftMock,
  });
}

/**
 * Displays the recipe creation form for testing.
 *
 * @returns The rendered recipe creation form.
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
async function fillRequiredRecipeFields() {
  fireEvent.change(
    await screen.findByRole("textbox", { name: "Recipe Title" }),
    {
      target: { value: "Homemade Pasta" },
    },
  );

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
      await fillRequiredRecipeFields();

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
      await fillRequiredRecipeFields();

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
    });
  });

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
