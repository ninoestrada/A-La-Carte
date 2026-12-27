/**
 * À La Carte's grocery price update script.
 * Collects grocery prices and saves them to Supabase.
 */

import { createClient } from "@supabase/supabase-js";

import { collectGroceryPrices } from "../src/lib/pricing/collectGroceryPrices";
import { saveGroceryPrices } from "../src/lib/pricing/saveGroceryPrices";

/**
 * Collects and saves the latest grocery prices.
 *
 * @throws If the Supabase connection details are missing.
 */
async function updateGroceryPrices(): Promise<void> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;

  if (!supabaseUrl || !supabaseSecretKey) {
    throw new Error("Missing Supabase connection details.");
  }

  const supabase = createClient(supabaseUrl, supabaseSecretKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });

  const collection = await collectGroceryPrices();
  const result = await saveGroceryPrices(supabase, collection);

  console.log(`BLS prices saved: ${result.blsPricesSaved}`);
  console.log(`Open Prices saved: ${result.openPricesSaved}`);

  const errors = [...collection.errors, ...result.errors];

  if (errors.length > 0) {
    errors.forEach((error) => console.error(error));
    process.exitCode = 1;
  }
}

updateGroceryPrices().catch((error) => {
  console.error("Failed to update grocery prices:", error);
  process.exitCode = 1;
});
