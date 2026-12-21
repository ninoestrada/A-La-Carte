/**
 * À La Carte's recipe instruction formatting.
 * Separates cooking instructions into individual steps.
 */

/**
 * Separates cooking instructions into steps and removes existing step labels.
 *
 * @param instructions - The original cooking instructions.
 * @returns The individual cooking steps.
 */
export function formatRecipeInstructions(
  instructions: string | null,
): string[] {
  if (!instructions?.trim()) {
    return [];
  }

  const text = instructions.trim().replace(/\r\n|\r/g, "\n");

  const stepPattern =
    /(?:^|\s+)((?:step\s+)?\d+|[A-Z])[.):]\s+|(?:^|\n)[ \t]*(step[ \t]+\d+)[ \t]*\n/gi;

  const matches = [...text.matchAll(stepPattern)];

  if (matches.length > 1 && matches[0].index === 0) {
    const firstLabel = matches[0][1] ?? matches[0][2];

    const numberedSteps = /^\d+$/.test(firstLabel.replace(/^step\s+/i, ""));

    const stepMatches: RegExpMatchArray[] = [];
    let expectedStep = 1;

    for (const match of matches) {
      const label = (match[1] ?? match[2]).replace(/^step\s+/i, "");

      const expectedLabel = numberedSteps
        ? String(expectedStep)
        : String.fromCharCode(64 + expectedStep);

      if (label.toUpperCase() === expectedLabel) {
        stepMatches.push(match);
        expectedStep++;
      }
    }

    if (stepMatches.length > 1 && stepMatches[0].index === 0) {
      return stepMatches
        .map((match, index) => {
          const start = match.index! + match[0].length;
          const end = stepMatches[index + 1]?.index ?? text.length;

          return text.slice(start, end).trim();
        })
        .filter(Boolean);
    }
  }

  const steps = text
    .split(/\n+/)
    .map((step) =>
      step
        .trim()
        .replace(/^step\s+\d+$/i, "")
        .replace(/^(?:(?:step\s+)?\d+|[A-Z])[.):]\s+/i, "")
        .trim(),
    )
    .filter(Boolean);

  if (steps.length > 1) {
    const formattedSteps: string[] = [];

    for (const step of steps) {
      const previousStep = formattedSteps[formattedSteps.length - 1];

      if (previousStep?.endsWith(":")) {
        formattedSteps[formattedSteps.length - 1] += ` ${step}`;
      } else {
        formattedSteps.push(step);
      }
    }

    return formattedSteps;
  }

  const segmenter = new Intl.Segmenter("en", {
    granularity: "sentence",
  });

  const sentences = Array.from(
    segmenter.segment(steps[0] ?? ""),
    ({ segment }) => segment.trim(),
  ).filter(Boolean);

  const formattedSteps: string[] = [];

  for (const sentence of sentences) {
    if (
      sentence.startsWith("(") &&
      sentence.endsWith(")") &&
      formattedSteps.length > 0
    ) {
      formattedSteps[formattedSteps.length - 1] += ` ${sentence}`;
    } else {
      formattedSteps.push(sentence);
    }
  }

  return formattedSteps;
}
