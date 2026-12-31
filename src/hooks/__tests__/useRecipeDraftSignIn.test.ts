/**
 * À La Carte's recipe draft sign-in hook tests.
 * Checks how recipe creation resumes after signing in.
 */

import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RECIPE_DRAFT_RESUME_KEY } from "@/lib/recipes/recipeDraftResume";

import { useRecipeDraftSignIn } from "../useRecipeDraftSignIn";

const { signInWithOAuthMock } = vi.hoisted(() => ({
  signInWithOAuthMock: vi.fn(),
}));

const DRAFT_ID = "11111111-1111-4111-8111-111111111111";

const preserveDraftMock = vi.fn<() => Promise<boolean>>();
const onErrorMock = vi.fn();

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      signInWithOAuth: signInWithOAuthMock,
    },
  }),
}));

beforeEach(() => {
  vi.resetAllMocks();

  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/");

  preserveDraftMock.mockResolvedValue(true);

  signInWithOAuthMock.mockResolvedValue({
    data: {
      provider: "google",
      url: "https://example.com/oauth",
    },
    error: null,
  });
});

afterEach(() => {
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/");
});

/**
 * Displays the recipe draft sign-in hook for a signed-out user.
 *
 * @returns The rendered recipe draft sign-in hook.
 */
function renderRecipeDraftSignIn() {
  return renderHook(() =>
    useRecipeDraftSignIn({
      draftState: {
        status: "ready",
        draftId: DRAFT_ID,
        userId: null,
        draft: null,
      },
      preserveDraft: preserveDraftMock,
      isSaving: false,
      onError: onErrorMock,
    }),
  );
}

describe("useRecipeDraftSignIn", () => {
  it("remembers the recipe modal after the draft has been saved", async () => {
    let resolveDraftSave!: (saved: boolean) => void;

    const pendingDraftSave = new Promise<boolean>((resolve) => {
      resolveDraftSave = resolve;
    });

    preserveDraftMock.mockReturnValueOnce(pendingDraftSave);

    signInWithOAuthMock.mockImplementationOnce(async () => {
      expect(window.sessionStorage.getItem(RECIPE_DRAFT_RESUME_KEY)).toBe(
        "modal",
      );

      return {
        data: {
          provider: "google",
          url: "https://example.com/oauth",
        },
        error: null,
      };
    });

    const { result } = renderRecipeDraftSignIn();

    let signInPromise!: Promise<void>;

    act(() => {
      signInPromise = result.current.handleSignIn();
    });

    expect(preserveDraftMock).toHaveBeenCalledTimes(1);

    expect(window.sessionStorage.getItem(RECIPE_DRAFT_RESUME_KEY)).toBeNull();

    expect(signInWithOAuthMock).not.toHaveBeenCalled();

    await act(async () => {
      resolveDraftSave(true);
      await signInPromise;
    });

    expect(window.sessionStorage.getItem(RECIPE_DRAFT_RESUME_KEY)).toBe(
      "modal",
    );

    expect(signInWithOAuthMock).toHaveBeenCalledWith({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
  });

  it("remembers the standalone recipe creation page", async () => {
    window.history.replaceState(null, "", "/recipes/new");

    const { result } = renderRecipeDraftSignIn();

    await act(async () => {
      await result.current.handleSignIn();
    });

    expect(window.sessionStorage.getItem(RECIPE_DRAFT_RESUME_KEY)).toBe("page");

    expect(signInWithOAuthMock).toHaveBeenCalledTimes(1);
  });

  it("does not remember a destination when the draft cannot be saved", async () => {
    preserveDraftMock.mockResolvedValueOnce(false);

    const { result } = renderRecipeDraftSignIn();

    await act(async () => {
      await result.current.handleSignIn();
    });

    expect(window.sessionStorage.getItem(RECIPE_DRAFT_RESUME_KEY)).toBeNull();

    expect(signInWithOAuthMock).not.toHaveBeenCalled();

    expect(result.current.isSigningIn).toBe(false);
  });

  it("removes the saved destination when Google sign-in fails", async () => {
    signInWithOAuthMock.mockResolvedValueOnce({
      data: {
        provider: "google",
        url: null,
      },
      error: new Error("Unable to sign in."),
    });

    const { result } = renderRecipeDraftSignIn();

    await act(async () => {
      await result.current.handleSignIn();
    });

    expect(window.sessionStorage.getItem(RECIPE_DRAFT_RESUME_KEY)).toBeNull();

    expect(onErrorMock).toHaveBeenLastCalledWith(
      "Unable to sign in. Your recipe draft is saved. Please try again.",
    );

    expect(result.current.isSigningIn).toBe(false);
  });

  it("removes the saved destination when returning through browser back navigation", async () => {
    const { result } = renderRecipeDraftSignIn();

    await act(async () => {
      await result.current.handleSignIn();
    });

    expect(window.sessionStorage.getItem(RECIPE_DRAFT_RESUME_KEY)).toBe(
      "modal",
    );

    expect(result.current.isSigningIn).toBe(true);

    const pageShowEvent = new Event("pageshow");

    Object.defineProperty(pageShowEvent, "persisted", {
      value: true,
    });

    act(() => {
      window.dispatchEvent(pageShowEvent);
    });

    expect(window.sessionStorage.getItem(RECIPE_DRAFT_RESUME_KEY)).toBeNull();

    expect(result.current.isSigningIn).toBe(false);
  });
});
