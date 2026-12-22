/**
 * À La Carte's root layout.
 * Defines the layout shared across all pages.
 */

import { createTheme, MantineProvider } from "@mantine/core";
import { GoogleAnalytics } from "@next/third-parties/google";
import { Analytics } from "@vercel/analytics/next";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { cormorant } from "@/lib/fonts";

import "@mantine/core/styles.layer.css";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const theme = createTheme({
  components: {
    Tooltip: {
      styles: {
        tooltip: {
          fontFamily: cormorant.style.fontFamily,
          fontSize: "17px",
          fontWeight: 500,
          letterSpacing: "0.02em",
        },
      },
    },
  },
});

export const metadata: Metadata = {
  title: "À La Carte",
  description: "Discover recipes made for you",
};

/**
 * Renders the shared layout for all pages.
 *
 * @param children - The content displayed inside the layout.
 * @returns The root layout.
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;

  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable}`}>
        <MantineProvider theme={theme}>{children}</MantineProvider>
        <Analytics />
        {gaId && <GoogleAnalytics gaId={gaId} />}
      </body>
    </html>
  );
}
