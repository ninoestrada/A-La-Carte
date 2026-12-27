/**
 * À La Carte's grocery price loading function.
 * Retrieves grocery prices from Open Prices.
 */

import { z } from "zod";

const OPEN_PRICES_API_URL = "https://prices.openfoodfacts.org/api/v1/prices";

const openPriceTypeSchema = z.enum(["PRODUCT", "CATEGORY"]);

const openPriceRecordSchema = z.object({
  id: z.number(),
  type: openPriceTypeSchema,
  price: z.number().nullish(),
  price_per: z.string().nullish(),
  currency: z.string().nullish(),
  date: z.iso.date().nullish(),
  category_tag: z.string().nullish(),
  product_name: z.string().nullish(),
  product: z
    .object({
      product_name: z.string().nullish(),
      product_quantity: z.number().nullish(),
      product_quantity_unit: z.string().nullish(),
      quantity: z.string().nullish(),
    })
    .nullish(),
  location: z
    .object({
      osm_name: z.string().nullish(),
      osm_address_country_code: z.string().nullish(),
    })
    .nullish(),
});

const openPricesResponseSchema = z.object({
  items: z.array(z.unknown()).transform((items) =>
    items.flatMap((item) => {
      const result = openPriceRecordSchema.safeParse(item);

      return result.success ? [result.data] : [];
    }),
  ),
  total: z.number(),
  pages: z.number(),
});

type OpenPriceType = z.infer<typeof openPriceTypeSchema>;

export type OpenPriceRecord = z.infer<typeof openPriceRecordSchema>;

type OpenPricesResponse = z.infer<typeof openPricesResponseSchema>;

/**
 * Retrieves grocery prices for an ingredient category.
 *
 * @param categoryTag - The ingredient category to search for.
 * @param priceType - The type of prices to retrieve.
 * @returns Grocery prices and information about the results.
 * @throws If prices cannot be retrieved.
 */
export async function fetchOpenPrices(
  categoryTag: string,
  priceType: OpenPriceType = "PRODUCT",
): Promise<OpenPricesResponse> {
  const searchParams = new URLSearchParams({
    currency: "USD",
    location__osm_address_country_code: "US",
    duplicate_of__isnull: "true",
    order_by: "-date",
    size: "50",
    type: priceType,
  });

  if (priceType === "PRODUCT") {
    searchParams.set("product__categories_tags__contains", categoryTag);
  } else {
    searchParams.set("category_tag", categoryTag);
  }

  const response = await fetch(`${OPEN_PRICES_API_URL}?${searchParams}`, {
    headers: {
      "User-Agent":
        "A-La-Carte/0.1 (https://github.com/ninoestrada/A-La-Carte)",
    },
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch Open Prices data: ${response.status}`);
  }

  const data = await response.json();

  return openPricesResponseSchema.parse(data);
}
