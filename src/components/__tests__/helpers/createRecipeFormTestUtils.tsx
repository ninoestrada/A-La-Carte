/**
 * À La Carte's recipe form test setup.
 * Provides shared recipe form mocks and functions for testing.
 */

import { MantineProvider } from "@mantine/core";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

import type { RecipeDraft } from "@/lib/recipes/recipeDraft";

import CreateRecipeForm from "../../CreateRecipeForm";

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

export {
  CreateRecipeForm,
  alertMock,
  clearDraftMock,
  createObjectURLMock,
  createRecipeMock,
  createTestDraft,
  DRAFT_ID,
  fillRequiredRecipeFields,
  findSavedRecipeMock,
  getUserMock,
  linkPhotoMock,
  pushMock,
  renderRecipeForm,
  revokeObjectURLMock,
  saveDraftMock,
  setGuestDraft,
  setRestoredDraft,
  signInWithOAuthMock,
  updateRecipeMock,
  uploadPhotoMock,
  useRecipeDraftMock,
  USER_ID,
};
