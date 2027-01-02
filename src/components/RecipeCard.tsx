/**
 * À La Carte's recipe card.
 * Displays recipe images and titles and reveals images when ready.
 */

"use client";

import { useCallback, useState } from "react";

import { cormorant } from "@/lib/fonts";

import classes from "./RecipeCard.module.css";

interface RecipeCardProps {
  id: string;
  image: string;
  title: string;
  onOpen: () => void;
  shouldReveal?: boolean;
}

export default function RecipeCard({
  id,
  image,
  title,
  onOpen,
  shouldReveal = true,
}: RecipeCardProps) {
  const [loadedImage, setLoadedImage] = useState<string | null>(null);
  const [failedImage, setFailedImage] = useState<string | null>(null);

  const hasImage = Boolean(image) && failedImage !== image;
  const isImageLoaded = hasImage && loadedImage === image;
  const isImageRevealed = isImageLoaded && shouldReveal;
  const isFallbackRevealed = !hasImage && shouldReveal;

  /**
   * Tracks when the recipe image is ready to display.
   * Handles cached images, loading errors, and image changes.
   *
   * @param element - The recipe image element.
   */
  const imageRef = useCallback(
    (element: HTMLImageElement | null) => {
      if (!element) {
        return;
      }

      let isActive = true;

      async function handleLoad() {
        if (!element) {
          return;
        }

        try {
          await element.decode();

          if (isActive) {
            setLoadedImage(image);
          }
        } catch {
          if (isActive) {
            setFailedImage(image);
          }
        }
      }

      function handleError() {
        if (isActive) {
          setFailedImage(image);
        }
      }

      element.addEventListener("load", handleLoad);
      element.addEventListener("error", handleError);

      if (element.complete) {
        if (element.naturalWidth > 0) {
          void handleLoad();
        } else {
          handleError();
        }
      }

      return () => {
        isActive = false;

        element.removeEventListener("load", handleLoad);
        element.removeEventListener("error", handleError);
      };
    },
    [image],
  );

  return (
    <button
      type="button"
      data-recipe-id={id}
      data-recipe-card
      className={classes.card}
      onClick={onOpen}
      aria-label={`View recipe: ${title}`}
    >
      {hasImage && (
        <span
          data-recipe-card-image
          className={classes.cardImage}
          aria-hidden="true"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={image}
            ref={imageRef}
            src={image}
            alt=""
            decoding="async"
            className={`${classes.image} ${
              isImageRevealed ? classes.imageLoaded : ""
            }`}
          />
        </span>
      )}

      {!hasImage && (
        <span
          aria-hidden="true"
          className={`${classes.cardFallback} ${
            isFallbackRevealed ? classes.cardFallbackRevealed : ""
          }`}
        />
      )}

      <span
        data-recipe-card-overlay
        className={`${classes.cardOverlay} ${
          !hasImage ? classes.noImage : ""
        } ${isFallbackRevealed ? classes.fallbackTitleRevealed : ""}`}
      >
        <span
          data-recipe-card-title
          className={`${cormorant.className} ${classes.cardTitle}`}
        >
          {title}
        </span>
      </span>
    </button>
  );
}
