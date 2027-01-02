/**
 * À La Carte's animated menu title.
 * Displays the title with a handwritten reveal.
 */

"use client";

import { Title } from "@mantine/core";
import { useId } from "react";

import { greatVibes } from "@/lib/fonts";

import classes from "./AnimatedMenuTitle.module.css";

const handwritingStrokes = [
  {
    path: "M28 57 C23 65 29 71 42 76 C62 83 101 79 104 60 C108 43 87 45 72 52 C53 61 35 87 27 109 C18 136 39 127 53 116 C69 103 79 91 86 83 C79 99 64 130 76 128 C86 130 94 119 98 106",
    width: 10,
  },
  {
    path: "M155 57 C140 55 130 70 135 83 C140 95 160 96 174 88 C189 78 206 51 195 48 C181 42 170 70 163 89 C154 112 145 130 128 135 C113 136 105 130 116 121 C132 108 166 114 184 126 C194 133 198 146 188 155",
    width: 11,
  },
  {
    path: "M214 93 C206 84 193 94 187 106 C177 127 190 129 202 109 L211 99 C204 110 199 126 207 124 C215 123 220 111 223 105",
    width: 10,
  },
  {
    path: "M252 45 C246 74 258 95 281 94 C310 94 322 73 313 59 C301 40 280 48 264 60 C249 72 240 98 244 114 C250 137 280 140 301 125 C307 121 312 112 315 106",
    width: 11,
  },
  {
    path: "M339 93 C332 85 322 93 316 105 C305 125 315 130 329 112 L337 98 C331 110 327 125 335 124 C343 124 347 115 351 105",
    width: 10,
  },
  {
    path: "M349 107 L356 86 Q360 77 357 84 L351 95 Q359 92 365 95 C359 107 350 125 359 124 C366 123 369 116 374 105",
    width: 9,
  },
  {
    path: "M391 72 C382 82 376 98 373 110 C368 126 377 128 388 115 L395 105",
    width: 10,
  },
  {
    path: "M373 87 L393 87",
    width: 6,
  },
  {
    path: "M394 108 C407 106 421 92 411 90 C402 87 393 99 391 112 C387 133 407 127 420 105",
    width: 10,
  },
];

/**
 * Displays the handwritten À La Carte title.
 *
 * @returns The menu title.
 */
export default function AnimatedMenuTitle() {
  const maskId = useId();

  return (
    <Title
      order={1}
      fw={400}
      aria-label="À La Carte"
      className={classes.menuTitle}
    >
      <svg
        data-homepage-title
        className={classes.titleGraphic}
        viewBox="0 20 440 140"
        aria-hidden="true"
      >
        <defs>
          <mask
            id={maskId}
            maskUnits="userSpaceOnUse"
            x={0}
            y={0}
            width={440}
            height={170}
          >
            {handwritingStrokes.map((stroke) => (
              <path
                key={stroke.path}
                data-homepage-title-stroke
                d={stroke.path}
                stroke="white"
                strokeWidth={stroke.width}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            ))}

            <path
              data-homepage-title-finish
              d="M0 0H440V170H0Z M84 20H106V46H84Z"
              fill="white"
              fillRule="evenodd"
            />

            <path
              data-homepage-title-accent
              d="M91 31 L99 43"
              stroke="white"
              strokeWidth={7}
              strokeLinecap="round"
              fill="none"
            />

            <rect
              data-homepage-title-accent-finish
              x={84}
              y={20}
              width={22}
              height={26}
              fill="white"
            />
          </mask>
        </defs>

        <text
          x={20}
          y={125}
          fontSize={100}
          fill="currentColor"
          mask={`url(#${maskId})`}
          className={greatVibes.className}
        >
          À La Carte
        </text>
      </svg>
    </Title>
  );
}
