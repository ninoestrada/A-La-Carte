/**
 * À La Carte's navigation bar.
 * Provides access to recipe creation, search, and account controls.
 */

"use client";

import { Box, Group } from "@mantine/core";
import Link from "next/link";

import SignInButton from "@/components/SignInButton";
import { cormorant } from "@/lib/fonts";

import RecipeSearch from "./RecipeSearch";

import classes from "./Navbar.module.css";

interface NavbarProps {
  search: string;
  setSearch: (value: string) => void;
  searchOpened: boolean;
  setSearchOpened: (value: boolean) => void;
  onCreateRecipe: () => void;
}

/**
 * Displays the main navigation bar.
 *
 * @param props - The search settings and recipe creation controls.
 * @returns The navigation bar.
 */
export default function Navbar({
  search,
  setSearch,
  searchOpened,
  setSearchOpened,
  onCreateRecipe,
}: NavbarProps) {
  return (
    <nav aria-label="Main navigation" className={classes.navbar}>
      <Group justify="space-between" align="center" gap="md">
        <Link
          href="/recipes/new"
          onClick={(event) => {
            event.preventDefault();
            onCreateRecipe();
          }}
          data-homepage-create-recipe
          className={`${cormorant.className} ${classes.createRecipe}`}
        >
          Create Recipe
        </Link>

        <Group gap="xs" align="center" wrap="nowrap">
          <Box data-homepage-search>
            <RecipeSearch
              search={search}
              setSearch={setSearch}
              opened={searchOpened}
              setOpened={setSearchOpened}
            />
          </Box>

          <Box data-homepage-account>
            <SignInButton provider="google" />
          </Box>
        </Group>
      </Group>
    </nav>
  );
}
