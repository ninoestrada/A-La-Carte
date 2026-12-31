/**
 * À La Carte's submitted recipe draft tests.
 * Checks that submitted recipe information is kept until saving is finished.
 */

import "fake-indexeddb/auto";

import { afterEach, describe, expect, it } from "vitest";

import {
  deleteRecipeDraft,
  loadRecipeDraft,
  type RecipeDraft,
  saveRecipeDraft,
} from "@/lib/recipes/recipeDraft";

const DRAFT_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "33333333-3333-4333-8333-333333333333";

const submittedDraft: RecipeDraft = {
  id: DRAFT_ID,
  version: 1,
  updatedAt: Date.now(),
  userId: USER_ID,
  title: "Homemade Pasta",
  cuisine: "Italian",
  cookTimeMinutes: 30,
  servings: 4,
  dietaryTags: [],
  ingredients: [{ name: "Flour", quantity: "2", unit: "cups" }],
  instructions: ["Prepare the pasta."],
  photo: null,
  submissionPending: true,
};

afterEach(async () => {
  await deleteRecipeDraft(DRAFT_ID);
});

describe("submitted recipe drafts", () => {
  it("does not overwrite the submitted information with later draft saves", async () => {
    await saveRecipeDraft(submittedDraft);

    await expect(
      saveRecipeDraft({ ...submittedDraft, title: "Changed title" }),
    ).rejects.toThrow("The recipe draft has already been submitted.");

    expect(await loadRecipeDraft(DRAFT_ID, USER_ID)).toMatchObject({
      status: "restored",
      draft: {
        title: "Homemade Pasta",
        submissionPending: true,
      },
    });
  });

  it("keeps the submitted information when releasing a rejected submission", async () => {
    await saveRecipeDraft(submittedDraft);

    await saveRecipeDraft(
      { ...submittedDraft, title: "Different title" },
      { releaseSubmission: true },
    );

    const result = await loadRecipeDraft(DRAFT_ID, USER_ID);

    expect(result).toMatchObject({
      status: "restored",
      draft: { title: "Homemade Pasta" },
    });

    if (result.status !== "restored") {
      throw new Error("The recipe draft was not restored.");
    }

    expect(result.draft.submissionPending).toBeUndefined();

    await saveRecipeDraft({ ...result.draft, title: "Corrected title" });

    expect(await loadRecipeDraft(DRAFT_ID, USER_ID)).toMatchObject({
      status: "restored",
      draft: { title: "Corrected title" },
    });
  });
});
