/**
 * À La Carte's recipe draft hook test setup.
 * Provides shared draft mocks and sample recipe information.
 */

import { afterEach, beforeEach, vi } from "vitest";

import { useRecipeDraft } from "@/hooks/useRecipeDraft";
import type { RecipeDraft } from "@/lib/recipes/recipeDraft";

const {
  deleteRecipeDraftMock,
  getOrCreateRecipeDraftIdMock,
  getUserMock,
  loadRecipeDraftMock,
  saveRecipeDraftMock,
} = vi.hoisted(() => ({
  deleteRecipeDraftMock: vi.fn(),
  getOrCreateRecipeDraftIdMock: vi.fn(),
  getUserMock: vi.fn(),
  loadRecipeDraftMock: vi.fn(),
  saveRecipeDraftMock: vi.fn(),
}));

const DRAFT_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_USER_ID = "22222222-2222-4222-8222-222222222222";
const USER_ID = "33333333-3333-4333-8333-333333333333";
const NEW_DRAFT_ID = "44444444-4444-4444-8444-444444444444";

const RECIPE_FIELDS = {
  title: "Homemade Pasta",
  cuisine: "Italian",
  cookTimeMinutes: 30,
  servings: 4,
  dietaryTags: ["Vegetarian"],
  ingredients: [{ name: "Flour", quantity: "2", unit: "cups" }],
  instructions: ["Prepare the pasta."],
  photo: null,
};

vi.mock("@/lib/recipes/recipeDraft", () => ({
  deleteRecipeDraft: deleteRecipeDraftMock,
  getOrCreateRecipeDraftId: getOrCreateRecipeDraftIdMock,
  loadRecipeDraft: loadRecipeDraftMock,
  saveRecipeDraft: saveRecipeDraftMock,
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getUser: getUserMock,
    },
  }),
}));

beforeEach(() => {
  vi.resetAllMocks();

  getOrCreateRecipeDraftIdMock.mockReturnValue(DRAFT_ID);

  getUserMock.mockResolvedValue({
    data: { user: null },
    error: null,
  });

  loadRecipeDraftMock.mockResolvedValue({
    status: "missing",
  });

  saveRecipeDraftMock.mockResolvedValue(undefined);
  deleteRecipeDraftMock.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

/**
 * Creates a saved recipe draft for testing.
 *
 * @param userId - The owner of the draft, or null for a guest.
 * @returns The saved recipe draft.
 */
function createTestDraft(userId: string | null = null): RecipeDraft {
  return {
    ...RECIPE_FIELDS,
    id: DRAFT_ID,
    version: 1,
    updatedAt: Date.now(),
    userId,
  };
}

export {
  createTestDraft,
  deleteRecipeDraftMock,
  DRAFT_ID,
  getOrCreateRecipeDraftIdMock,
  getUserMock,
  loadRecipeDraftMock,
  NEW_DRAFT_ID,
  OTHER_USER_ID,
  RECIPE_FIELDS,
  saveRecipeDraftMock,
  USER_ID,
  useRecipeDraft,
};
