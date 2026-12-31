/**
 * À La Carte's recipe creation form tests.
 * Tests form validation, draft saving and restoration, sign-in, and recipe submission.
 */

import { MantineProvider } from "@mantine/core";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createRecipeDraftPhoto,
  restoreRecipeDraftPhoto,
  type RecipeDraft,
} from "@/lib/recipes/recipeDraft";

import CreateRecipeForm from "../CreateRecipeForm";

const {
  alertMock,
  clearDraftMock,
  createRecipeMock,
  findSavedRecipeMock,
  getUserMock,
  linkPhotoMock,
  pushMock,
  saveDraftMock,
  signInWithOAuthMock,
  updateRecipeMock,
  uploadPhotoMock,
  useRecipeDraftMock,
} = vi.hoisted(() => ({
  alertMock: vi.fn(),
  clearDraftMock: vi.fn(),
  createRecipeMock: vi.fn(),
  findSavedRecipeMock: vi.fn(),
  getUserMock: vi.fn(),
  linkPhotoMock: vi.fn(),
  pushMock: vi.fn(),
  saveDraftMock: vi.fn(),
  signInWithOAuthMock: vi.fn(),
  updateRecipeMock: vi.fn(),
  uploadPhotoMock: vi.fn(),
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
  useRecipeDraft: () => ({
    ...useRecipeDraftMock(),
    clearDraft: clearDraftMock,
  }),
}));

vi.mock("@/lib/fonts", () => ({
  cormorant: { className: "cormorant" },
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getUser: getUserMock,
      signInWithOAuth: signInWithOAuthMock,
    },
    rpc: createRecipeMock,
    storage: {
      from: () => ({
        upload: uploadPhotoMock,
      }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            maybeSingle: findSavedRecipeMock,
          }),
        }),
      }),
      update: updateRecipeMock,
    }),
  }),
}));

beforeEach(() => {
  vi.resetAllMocks();

  vi.stubGlobal("alert", alertMock);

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

  findSavedRecipeMock.mockResolvedValue({
    data: null,
    error: null,
  });

  createRecipeMock.mockResolvedValue({
    data: {
      recipeId: "recipe-1",
      wasCreated: true,
      imageUrl: null,
    },
    error: null,
  });

  uploadPhotoMock.mockResolvedValue({
    error: null,
  });

  linkPhotoMock.mockResolvedValue({
    data: { id: "recipe-1" },
    error: null,
  });

  updateRecipeMock.mockReturnValue({
    eq: () => ({
      eq: () => ({
        select: () => ({
          single: linkPhotoMock,
        }),
      }),
    }),
  });

  saveDraftMock.mockResolvedValue(true);
  clearDraftMock.mockResolvedValue(true);

  signInWithOAuthMock.mockResolvedValue({
    data: {
      provider: "google",
      url: "https://example.com/oauth",
    },
    error: null,
  });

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
 * Sets the authentication status and recipe draft for a signed-out user.
 *
 * @param draft - The saved recipe draft, or null if no draft exists.
 */
function setGuestDraft(draft: RecipeDraft | null = null) {
  getUserMock.mockResolvedValue({
    data: {
      user: null,
    },
    error: {
      name: "AuthSessionMissingError",
      message: "Auth session missing.",
    },
  });

  useRecipeDraftMock.mockReturnValue({
    draftState: {
      status: "ready",
      draftId: DRAFT_ID,
      userId: null,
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

    it("allows a signed-in user to save a recipe when draft storage is unavailable", async () => {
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

      await waitFor(() => {
        expect(createRecipeMock).toHaveBeenCalledWith(
          "create_recipe_once",
          expect.objectContaining({
            p_creation_request_id: expect.any(String),
            p_title: "Homemade Pasta",
          }),
        );
      });

      await waitFor(() => {
        expect(pushMock).toHaveBeenCalledWith("/recipes/recipe-1");
      });

      expect(signInWithOAuthMock).not.toHaveBeenCalled();
      expect(saveDraftMock).not.toHaveBeenCalled();
      expect(clearDraftMock).not.toHaveBeenCalled();
    });
  });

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
      ).toBeEnabled();

      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(pushMock).toHaveBeenCalledWith("/recipes/recipe-1");
      });

      expect(createRecipeMock).toHaveBeenCalledTimes(2);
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

      expect(saveDraftMock).not.toHaveBeenCalled();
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

      firstForm.unmount();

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

      firstForm.unmount();

      createRecipeMock.mockResolvedValueOnce({
        data: {
          recipeId: "recipe-1",
          wasCreated: false,
          imageUrl: null,
        },
        error: null,
      });

      renderRecipeForm();

      fireEvent.click(
        await screen.findByRole("button", {
          name: "Save Recipe",
        }),
      );

      await waitFor(() => {
        expect(pushMock).toHaveBeenCalledExactlyOnceWith("/recipes/recipe-1");
      });

      expect(createRecipeMock).toHaveBeenCalledTimes(2);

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

      firstForm.unmount();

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
