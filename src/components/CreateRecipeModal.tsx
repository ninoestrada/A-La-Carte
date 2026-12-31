/**
 * À La Carte's recipe creation modal.
 * Displays the recipe form and welcomes users back after signing in.
 */

"use client";

import { Alert, Divider, Modal, Stack, Text } from "@mantine/core";
import { IconArrowLeft, IconX } from "@tabler/icons-react";

import { cormorant, greatVibes } from "@/lib/fonts";

import CreateRecipeForm from "./CreateRecipeForm";
import Footer from "./Footer";

import classes from "./CreateRecipeModal.module.css";
import modalClasses from "./FullRecipeModal.module.css";

export type RecipeResumeStatus = "signed-in" | "signed-out";

interface CreateRecipeModalProps {
  opened: boolean;
  onClose: () => void;
  onSuccess: (recipeId: string) => void;
  resumeStatus?: RecipeResumeStatus | null;
}

/**
 * Displays the recipe creation form and allows users to continue
 * editing their draft after signing in or returning without signing in.
 *
 * @param props - Controls the modal and handles recipe creation.
 * @returns The recipe creation modal.
 */
export default function CreateRecipeModal({
  opened,
  onClose,
  onSuccess,
  resumeStatus = null,
}: CreateRecipeModalProps) {
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      size="100%"
      centered
      withCloseButton={false}
      padding={0}
      radius={0}
      scrollAreaComponent={undefined}
      closeOnEscape
      classNames={{
        overlay: modalClasses.overlay,
        content: modalClasses.modalContent,
        body: modalClasses.modalBody,
        inner: modalClasses.modalInner,
      }}
      transitionProps={{
        transition: "pop",
        duration: 450,
        timingFunction: "ease",
      }}
      title="Create Recipe"
      styles={{ header: { display: "none" } }}
    >
      <main className={modalClasses.recipePaper}>
        <div className={modalClasses.topBar}>
          <button
            type="button"
            className={`${cormorant.className} ${modalClasses.backLink}`}
            onClick={onClose}
          >
            <IconArrowLeft size={18} stroke={1.6} />
            Back to Menu
          </button>

          <button
            type="button"
            className={modalClasses.closeButton}
            onClick={onClose}
            aria-label="Close create recipe"
          >
            <IconX size={20} stroke={1.6} />
          </button>
        </div>

        <Stack gap="lg">
          <header className={modalClasses.header}>
            <Text
              className={`${greatVibes.className} ${modalClasses.menuTitle}`}
            >
              À La Carte
            </Text>

            <h1
              className={`${cormorant.className} ${modalClasses.recipeTitle}`}
            >
              Create Recipe
            </h1>
          </header>

          <Divider className={modalClasses.divider} />

          <div className={classes.formContainer}>
            {resumeStatus && (
              <Alert
                className={`${cormorant.className} ${classes.formAlert}`}
                color={resumeStatus === "signed-in" ? "green" : "yellow"}
                variant="light"
                role="status"
                mb="md"
              >
                {resumeStatus === "signed-in"
                  ? "You're signed in. You can continue editing your recipe."
                  : "Sign-in wasn't completed. You can continue editing your recipe and try again."}
              </Alert>
            )}

            <CreateRecipeForm onSuccess={onSuccess} embedded />
          </div>

          <Divider className={modalClasses.divider} />

          <Footer />
        </Stack>
      </main>
    </Modal>
  );
}
