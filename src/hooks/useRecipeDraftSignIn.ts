/**
 * À La Carte's recipe draft sign-in hook.
 * Preserves unfinished recipes before signing in with Google.
 */

"use client";

import { useEffect, useRef, useState } from "react";

import type { useRecipeDraft } from "@/hooks/useRecipeDraft";
import { createClient } from "@/lib/supabase/client";

type AuthStatus = "loading" | "signed-in" | "signed-out" | "unknown";

type RecipeDraftState = ReturnType<typeof useRecipeDraft>["draftState"];

interface UseRecipeDraftSignInOptions {
  draftState: RecipeDraftState;
  preserveDraft: () => Promise<boolean>;
  isSaving: boolean;
  onError: (message: string | null) => void;
}

const DRAFT_SIGN_IN_ERROR =
  "Your recipe draft could not be saved. Please keep this form open and try again before signing in.";

/**
 * Determines whether the user is signed in and preserves the recipe draft
 * before redirecting a signed-out user to Google.
 *
 * @param options - The recipe draft state and sign-in settings.
 * @returns The authentication status and recipe sign-in functions.
 */
export function useRecipeDraftSignIn({
  draftState,
  preserveDraft,
  isSaving,
  onError,
}: UseRecipeDraftSignInOptions) {
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [authStatusWithoutDraft, setAuthStatusWithoutDraft] =
    useState<AuthStatus>("loading");

  const signInInProgress = useRef(false);
  const isMounted = useRef(false);

  const isGuest =
    draftState.status === "ready"
      ? draftState.userId === null
      : authStatusWithoutDraft === "signed-out";

  const isCheckingAuth =
    draftState.status === "unavailable" && authStatusWithoutDraft === "loading";

  useEffect(() => {
    isMounted.current = true;

    /**
     * Restores editing when the user returns to the form through
     * the browser's back navigation.
     */
    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted) {
        signInInProgress.current = false;
        setIsSigningIn(false);
      }
    }

    window.addEventListener("pageshow", handlePageShow);

    return () => {
      isMounted.current = false;
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, []);

  useEffect(() => {
    if (draftState.status !== "unavailable") {
      return;
    }

    let isActive = true;

    /**
     * Checks the user's authentication status when draft storage
     * is unavailable.
     */
    async function checkAuthStatus() {
      try {
        const supabase = createClient();

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError && authError.name !== "AuthSessionMissingError") {
          throw authError;
        }

        if (isActive) {
          setAuthStatusWithoutDraft(user ? "signed-in" : "signed-out");
        }
      } catch (error) {
        console.error("Unable to check sign-in status:", error);

        if (isActive) {
          setAuthStatusWithoutDraft("unknown");
        }
      }
    }

    void checkAuthStatus();

    return () => {
      isActive = false;
    };
  }, [draftState.status]);

  /**
   * Indicates whether a sign-in attempt is currently in progress.
   *
   * @returns Whether sign-in is in progress.
   */
  function isSignInPending(): boolean {
    return signInInProgress.current;
  }

  /**
   * Updates the authentication status when the user is signed out
   * and draft storage is unavailable.
   */
  function markSignedOut() {
    setAuthStatusWithoutDraft("signed-out");
  }

  /**
   * Saves the latest recipe draft before starting Google sign-in.
   * Prevents redirection when the draft cannot be saved.
   */
  async function handleSignIn() {
    if (signInInProgress.current || isSaving) return;

    onError(null);

    if (draftState.status !== "ready" || draftState.userId !== null) {
      onError(DRAFT_SIGN_IN_ERROR);
      return;
    }

    signInInProgress.current = true;
    setIsSigningIn(true);

    let draftSaved = false;
    let isRedirecting = false;

    try {
      draftSaved = await preserveDraft();

      if (!isMounted.current) return;

      if (!draftSaved) {
        onError(DRAFT_SIGN_IN_ERROR);
        return;
      }

      const supabase = createClient();

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        throw error;
      }

      if (!data.url) {
        throw new Error("The sign-in redirect URL is missing.");
      }

      isRedirecting = true;
    } catch (error) {
      console.error("Unable to sign in from the recipe form:", error);

      if (isMounted.current) {
        onError(
          draftSaved
            ? "Unable to sign in. Your recipe draft is saved. Please try again."
            : DRAFT_SIGN_IN_ERROR,
        );
      }
    } finally {
      if (!isRedirecting) {
        signInInProgress.current = false;

        if (isMounted.current) {
          setIsSigningIn(false);
        }
      }
    }
  }

  return {
    isGuest,
    isCheckingAuth,
    isSigningIn,
    isSignInPending,
    markSignedOut,
    handleSignIn,
  };
}
