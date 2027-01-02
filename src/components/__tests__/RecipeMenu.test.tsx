/**
 * À La Carte's recipe menu tests.
 * Checks recipe browsing, pagination, and opening recipes.
 */

import { MantineProvider } from "@mantine/core";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fetchExternalRecipe } from "@/lib/recipes/fetchExternalRecipe";
import type {
  ExternalRecipeDetails,
  LocalRecipeSummary,
} from "@/lib/recipes/types";

import RecipeMenu from "../RecipeMenu";

vi.mock("next/font/google", () => ({
  Cormorant_Garamond: () => ({ className: "cormorant" }),
  Great_Vibes: () => ({ className: "great-vibes" }),
}));

vi.mock("@/lib/fonts", () => ({
  cormorant: { className: "cormorant" },
  greatVibes: { className: "great-vibes" },
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({}),
}));

vi.mock("@/lib/recipes/fetchExternalRecipe", () => ({
  fetchExternalRecipe: vi.fn(),
}));

vi.mock("../IngredientIllustration", () => ({
  IngredientIllustration: () => null,
}));

vi.mock("../Footer", () => ({
  default: () => null,
}));

vi.mock("@mantine/carousel", () => ({
  Carousel: Object.assign(
    ({ children }: { children: ReactNode }) => <div>{children}</div>,
    {
      Slide: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    },
  ),
}));

const externalRecipe: ExternalRecipeDetails = {
  id: "52771",
  source: "themealdb",
  title: "Spicy Arrabiata Penne",
  image_url: "https://example.com/pasta.jpg",
  cuisine: "Italian",
  category: "Vegetarian",
  cook_time_minutes: null,
  servings: null,
  dietary_tags: null,
  estimated_cost: null,
  recipe_ingredients: [
    {
      name: "Penne rigate",
      quantity: "1 pound",
    },
  ],
  instructions: "Boil the pasta.\nPrepare the sauce.",
  video_url: null,
  source_url: null,
};

const localRecipe: LocalRecipeSummary = {
  id: "local-1",
  source: "local",
  title: "Homemade Pasta",
  image_url: "https://example.com/homemade-pasta.jpg",
  cuisine: "Italian",
  category: "Vegetarian",
  cook_time_minutes: 30,
  servings: 4,
  dietary_tags: null,
  estimated_cost: null,
  recipe_ingredients: [],
};

const fetchExternalRecipeMock = vi.mocked(fetchExternalRecipe);

beforeEach(() => {
  vi.resetAllMocks();

  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );

  fetchExternalRecipeMock.mockResolvedValue(externalRecipe);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/**
 * Displays the recipe menu for testing.
 *
 * @param view - Whether to display menu or gallery view.
 * @param recipes - The recipes to display.
 * @returns The recipe menu test component.
 */
function renderRecipeMenu(
  view: "menu" | "gallery",
  recipes = [externalRecipe, localRecipe],
) {
  return (
    <MantineProvider env="test">
      <RecipeMenu
        sections={[
          {
            id: "italian",
            title: "Italian",
            recipes,
          },
        ]}
        globalView={view}
        viewOverrides={{}}
        onGlobalViewChange={vi.fn()}
        onSectionViewChange={vi.fn()}
        navigation={null}
        searchQuery=""
        searchResults={[]}
        searchLoading={false}
      />
    </MantineProvider>
  );
}

describe("RecipeMenu", () => {
  it("displays local and external recipes in menu and gallery views", () => {
    const { rerender } = render(renderRecipeMenu("menu"));

    expect(screen.getByText(externalRecipe.title)).toBeInTheDocument();
    expect(screen.getByText(localRecipe.title)).toBeInTheDocument();

    rerender(renderRecipeMenu("gallery"));

    expect(screen.getByText(externalRecipe.title)).toBeInTheDocument();
    expect(screen.getByText(localRecipe.title)).toBeInTheDocument();
  });

  it("displays the correct recipes when moving between menu pages", () => {
    vi.mocked(window.matchMedia).mockImplementation((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    const recipes = Array.from({ length: 6 }, (_, index) => ({
      ...localRecipe,
      id: `local-${index + 1}`,
      title: `Recipe ${index + 1}`,
    }));

    render(renderRecipeMenu("menu", recipes));

    const previousButton = screen.getByRole("button", {
      name: "Previous five recipes",
    });

    const nextButton = screen.getByRole("button", {
      name: "Next five recipes",
    });

    expect(previousButton).toBeDisabled();
    expect(nextButton).toBeEnabled();
    expect(screen.getByText("1 / 2")).toBeInTheDocument();
    expect(screen.getByText("Recipe 1")).toBeInTheDocument();
    expect(screen.getByText("Recipe 5")).toBeInTheDocument();
    expect(screen.queryByText("Recipe 6")).not.toBeInTheDocument();

    fireEvent.click(nextButton);

    expect(screen.getByText("2 / 2")).toBeInTheDocument();
    expect(screen.getByText("Recipe 6")).toBeInTheDocument();
    expect(screen.queryByText("Recipe 1")).not.toBeInTheDocument();
    expect(screen.queryByText("Recipe 5")).not.toBeInTheDocument();
    expect(previousButton).toBeEnabled();
    expect(nextButton).toBeDisabled();

    fireEvent.click(previousButton);

    expect(screen.getByText("1 / 2")).toBeInTheDocument();
    expect(screen.getByText("Recipe 1")).toBeInTheDocument();
    expect(screen.getByText("Recipe 5")).toBeInTheDocument();
    expect(screen.queryByText("Recipe 6")).not.toBeInTheDocument();
    expect(previousButton).toBeDisabled();
    expect(nextButton).toBeEnabled();
  });

  it("opens the preview and full recipe for an external recipe", async () => {
    render(renderRecipeMenu("menu"));

    fireEvent.click(screen.getByText(externalRecipe.title));

    const recipePreview = await screen.findByRole("dialog");

    expect(
      await within(recipePreview).findByText("Penne rigate"),
    ).toBeInTheDocument();

    expect(within(recipePreview).getByText("1 pound")).toBeInTheDocument();

    fireEvent.click(
      within(recipePreview).getByRole("button", { name: "View Recipe" }),
    );

    expect(await screen.findByText("Boil the pasta.")).toBeInTheDocument();

    expect(screen.getByText("Prepare the sauce.")).toBeInTheDocument();

    expect(fetchExternalRecipeMock).toHaveBeenCalledWith(
      externalRecipe.id,
      expect.any(AbortSignal),
    );
  });
});
