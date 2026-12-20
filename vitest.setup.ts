/**
 * Sets up shared tools for testing À La Carte.
 * Cleans up rendered components after each test.
 */

import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(cleanup);
