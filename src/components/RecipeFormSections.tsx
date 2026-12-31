/**
 * À La Carte's recipe form sections.
 * Displays the editable ingredient and cooking instruction fields.
 */

"use client";

import { Button, Grid, Textarea, TextInput } from "@mantine/core";

import type { RecipeDraft } from "@/lib/recipes/recipeDraft";
import {
  countCharacters,
  MAX_INGREDIENT_NAME_LENGTH,
  MAX_INGREDIENT_QUANTITY_LENGTH,
  MAX_INGREDIENT_UNIT_LENGTH,
  MAX_INSTRUCTION_LENGTH,
} from "@/lib/recipes/recipeFormValidation";

import classes from "./CreateRecipeModal.module.css";

type IngredientField = "name" | "quantity" | "unit";

interface RecipeIngredientFieldsProps {
  ingredients: RecipeDraft["ingredients"];
  hasSubmitted: boolean;
  disabled: boolean;
  onAdd: () => void;
  onRemove: (index: number) => void;
  onUpdate: (index: number, field: IngredientField, value: string) => void;
}

interface RecipeInstructionFieldsProps {
  instructions: string[];
  hasSubmitted: boolean;
  disabled: boolean;
  onAdd: () => void;
  onRemove: (index: number) => void;
  onUpdate: (index: number, value: string) => void;
}

/**
 * Displays the recipe ingredient fields and their editing controls.
 *
 * @param props - The ingredient values and editing functions.
 * @returns The recipe ingredients section.
 */
export function RecipeIngredientFields({
  ingredients,
  hasSubmitted,
  disabled,
  onAdd,
  onRemove,
  onUpdate,
}: RecipeIngredientFieldsProps) {
  return (
    <>
      <h2 className={classes.sectionTitle}>Ingredients</h2>

      {ingredients.map((ingredient, index) => (
        <Grid key={index} align="start">
          <Grid.Col span={{ base: 12, sm: 5 }}>
            <TextInput
              label="Ingredient"
              placeholder="e.g. Flour"
              required
              value={ingredient.name}
              disabled={disabled}
              onChange={(event) =>
                onUpdate(index, "name", event.currentTarget.value)
              }
              error={
                (hasSubmitted || ingredient.name.length > 0) &&
                countCharacters(ingredient.name) === 0
                  ? "Ingredient name is required"
                  : countCharacters(ingredient.name) >
                      MAX_INGREDIENT_NAME_LENGTH
                    ? `Ingredient name cannot exceed ${MAX_INGREDIENT_NAME_LENGTH} characters`
                    : undefined
              }
            />
          </Grid.Col>

          <Grid.Col span={{ base: 6, sm: 2 }}>
            <TextInput
              label="Quantity"
              placeholder="e.g. 2"
              value={ingredient.quantity}
              disabled={disabled}
              onChange={(event) =>
                onUpdate(index, "quantity", event.currentTarget.value)
              }
              error={
                countCharacters(ingredient.quantity) >
                MAX_INGREDIENT_QUANTITY_LENGTH
                  ? `Quantity cannot exceed ${MAX_INGREDIENT_QUANTITY_LENGTH} characters`
                  : undefined
              }
            />
          </Grid.Col>

          <Grid.Col span={{ base: 6, sm: 2 }}>
            <TextInput
              label="Unit"
              placeholder="e.g. cups"
              value={ingredient.unit}
              disabled={disabled}
              onChange={(event) =>
                onUpdate(index, "unit", event.currentTarget.value)
              }
              error={
                countCharacters(ingredient.unit) > MAX_INGREDIENT_UNIT_LENGTH
                  ? `Unit cannot exceed ${MAX_INGREDIENT_UNIT_LENGTH} characters`
                  : undefined
              }
            />
          </Grid.Col>

          <Grid.Col span={{ base: 12, sm: 3 }} className={classes.removeColumn}>
            <Button
              variant="subtle"
              className={classes.removeButton}
              onClick={() => onRemove(index)}
              disabled={disabled || ingredients.length === 1}
            >
              Remove
            </Button>
          </Grid.Col>
        </Grid>
      ))}

      <Button variant="outline" onClick={onAdd} disabled={disabled}>
        + Add Ingredient
      </Button>
    </>
  );
}

/**
 * Displays the cooking instruction fields and their editing controls.
 *
 * @param props - The cooking instructions and editing functions.
 * @returns The cooking instructions section.
 */
export function RecipeInstructionFields({
  instructions,
  hasSubmitted,
  disabled,
  onAdd,
  onRemove,
  onUpdate,
}: RecipeInstructionFieldsProps) {
  return (
    <>
      <h2 className={classes.sectionTitle}>Cooking Instructions</h2>

      {instructions.map((instruction, index) => (
        <Grid key={index} align="start">
          <Grid.Col span={{ base: 12, sm: 10 }}>
            <Textarea
              label={`Step ${index + 1}`}
              placeholder="Describe what to do..."
              required
              autosize
              minRows={2}
              value={instruction}
              disabled={disabled}
              onChange={(event) => onUpdate(index, event.currentTarget.value)}
              error={
                (hasSubmitted || instruction.length > 0) &&
                countCharacters(instruction) === 0
                  ? "Cooking instruction is required"
                  : countCharacters(instruction) > MAX_INSTRUCTION_LENGTH
                    ? `Cooking instructions cannot exceed ${MAX_INSTRUCTION_LENGTH} characters`
                    : undefined
              }
            />
          </Grid.Col>

          <Grid.Col
            span={{ base: 12, sm: 2 }}
            className={`${classes.removeColumn} ${classes.removeStepColumn}`}
          >
            <Button
              variant="subtle"
              className={classes.removeButton}
              onClick={() => onRemove(index)}
              disabled={disabled || instructions.length === 1}
            >
              Remove
            </Button>
          </Grid.Col>
        </Grid>
      ))}

      <Button variant="outline" onClick={onAdd} disabled={disabled}>
        + Add Step
      </Button>
    </>
  );
}
