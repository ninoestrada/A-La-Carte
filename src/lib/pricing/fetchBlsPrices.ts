/**
 * À La Carte's BLS grocery price loading function.
 * Retrieves average grocery prices in the United States.
 */

import { z } from "zod";

const BLS_API_URL = "https://api.bls.gov/publicAPI/v2/timeseries/data/";

const blsResponseSchema = z.object({
  status: z.literal("REQUEST_SUCCEEDED"),
  Results: z.object({
    series: z.array(
      z.object({
        seriesID: z.string(),
        data: z.array(
          z.object({
            year: z.string(),
            period: z.string(),
            value: z.string(),
          }),
        ),
      }),
    ),
  }),
});

export type BlsPriceRecord = {
  source: "bls";
  seriesId: string;
  price: number;
  currency: "USD";
  month: string;
};

/**
 * Retrieves the latest average grocery prices from BLS.
 *
 * @param seriesIds - The IDs of the grocery prices to retrieve.
 * @returns The latest available prices and their months.
 * @throws If prices cannot be retrieved.
 */
export async function fetchBlsPrices(
  seriesIds: string[],
): Promise<BlsPriceRecord[]> {
  const response = await fetch(BLS_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      seriesid: seriesIds,
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch BLS prices: ${response.status}`);
  }

  const data = blsResponseSchema.parse(await response.json());

  return data.Results.series.flatMap((series) => {
    const latestPrice = series.data
      .filter(
        (record) =>
          /^M(0[1-9]|1[0-2])$/.test(record.period) &&
          Number.isFinite(Number(record.value)) &&
          Number(record.value) > 0,
      )
      .sort((first, second) =>
        `${second.year}${second.period}`.localeCompare(
          `${first.year}${first.period}`,
        ),
      )[0];

    if (!latestPrice) {
      return [];
    }

    return [
      {
        source: "bls",
        seriesId: series.seriesID,
        price: Number(latestPrice.value),
        currency: "USD",
        month: `${latestPrice.year}-${latestPrice.period.slice(1)}`,
      },
    ];
  });
}
