/**
 * À La Carte's recipe browser tests.
 * Checks how users return to recipe creation after signing in.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { RecipeResumeStatus } from "@/components/CreateRecipeModal";
import {
  RECIPE_DRAFT_RESUME_KEY,
  rememberRecipeDraftResume,
} from "@/lib/recipes/recipeDraftResume";

import RecipeBrowser from "../RecipeBrowser";

const { replaceMock, refreshMock } = vi.hoisted(() => ({
  replaceMock: vi.fn(),
  refreshMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: replaceMock,
    refresh: refreshMock,
  }),
}));

vi.mock("@/hooks/useExternalRecipeSearch", () => ({
  useExternalRecipeSearch: () => ({
    recipes: [],
    loading: false,
  }),
}));

vi.mock("@/components/Navbar", () => ({
  default: ({ onCreateRecipe }: { onCreateRecipe: () => void }) => (
    <button onClick={onCreateRecipe}>Create Recipe</button>
  ),
}));

vi.mock("@/components/RecipeMenu", () => ({
  default: ({ navigation }: { navigation: ReactNode }) => <>{navigation}</>,
}));

vi.mock("@/components/CreateRecipeModal", () => ({
  default: ({
    opened,
    onClose,
    resumeStatus,
  }: {
    opened: boolean;
    onClose: () => void;
    resumeStatus?: RecipeResumeStatus | null;
  }) =>
    opened ? (
      <div
        role="dialog"
        aria-label="Create Recipe"
        data-resume-status={resumeStatus ?? "manual"}
      >
        <button onClick={onClose}>Close create recipe</button>
      </div>
    ) : null,
}));

beforeEach(() => {
  vi.resetAllMocks();
  window.sessionStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  window.sessionStorage.clear();
});

/**
 * Displays the recipe browser with the selected sign-in status.
 *
 * @param isSignedIn - Whether the user is signed in.
 * @returns The rendered recipe browser.
 */
function renderRecipeBrowser(isSignedIn = true) {
  return render(
    <RecipeBrowser
      recipes={[]}
      myRecipes={[]}
      isSignedIn={isSignedIn}
      myRecipesLoadError={false}
    />,
  );
}

describe("RecipeBrowser", () => {
  describe("Resume recipe creation", () => {
    it("keeps the recipe modal closed after ordinary sign-in", async () => {
      const getItemSpy = vi.spyOn(Storage.prototype, "getItem");

      renderRecipeBrowser();

      await waitFor(() => {
        expect(getItemSpy).toHaveBeenCalledWith(RECIPE_DRAFT_RESUME_KEY);
      });

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(replaceMock).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole("button", { name: "Create Recipe" }));

      expect(
        screen.getByRole("dialog", { name: "Create Recipe" }),
      ).toHaveAttribute("data-resume-status", "manual");
    });

    it("automatically reopens the recipe modal only once after signing in", async () => {
      rememberRecipeDraftResume("modal");

      const { unmount } = renderRecipeBrowser();

      expect(
        await screen.findByRole("dialog", { name: "Create Recipe" }),
      ).toHaveAttribute("data-resume-status", "signed-in");

      expect(window.sessionStorage.getItem(RECIPE_DRAFT_RESUME_KEY)).toBeNull();

      fireEvent.click(
        screen.getByRole("button", { name: "Close create recipe" }),
      );

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Create Recipe" }));

      expect(
        screen.getByRole("dialog", { name: "Create Recipe" }),
      ).toHaveAttribute("data-resume-status", "manual");

      unmount();

      const getItemSpy = vi.spyOn(Storage.prototype, "getItem");

      renderRecipeBrowser();

      await waitFor(() => {
        expect(getItemSpy).toHaveBeenCalledWith(RECIPE_DRAFT_RESUME_KEY);
      });

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("reopens the recipe modal when the user returns without signing in", async () => {
      rememberRecipeDraftResume("modal");

      renderRecipeBrowser(false);

      expect(
        await screen.findByRole("dialog", { name: "Create Recipe" }),
      ).toHaveAttribute("data-resume-status", "signed-out");

      expect(window.sessionStorage.getItem(RECIPE_DRAFT_RESUME_KEY)).toBeNull();

      expect(replaceMock).not.toHaveBeenCalled();
    });

    it("returns the user to the standalone recipe creation page", async () => {
      rememberRecipeDraftResume("page");

      renderRecipeBrowser();

      await waitFor(() => {
        expect(replaceMock).toHaveBeenCalledWith("/recipes/new");
      });

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      expect(window.sessionStorage.getItem(RECIPE_DRAFT_RESUME_KEY)).toBeNull();
    });

    it("ignores an invalid recipe creation destination", async () => {
      window.sessionStorage.setItem(
        RECIPE_DRAFT_RESUME_KEY,
        "https://example.com",
      );

      renderRecipeBrowser();

      await waitFor(() => {
        expect(
          window.sessionStorage.getItem(RECIPE_DRAFT_RESUME_KEY),
        ).toBeNull();
      });

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(replaceMock).not.toHaveBeenCalled();
    });
  });
});
