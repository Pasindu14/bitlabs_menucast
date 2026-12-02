/**
 * Bitlabs Sans for Next.js (next/font/local).
 * Paths are relative to this file, so the folder works wherever you drop it.
 *
 *   Text    -> body, UI, labels (under 20px)
 *   Display -> headings, big numbers (20px and up, tighter spacing)
 */
import localFont from "next/font/local";

export const bitlabsText = localFont({
  src: [
    { path: "./fonts/BitlabsSansText-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/BitlabsSansText-Medium.woff2", weight: "500", style: "normal" },
    { path: "./fonts/BitlabsSansText-Semibold.woff2", weight: "600", style: "normal" },
    { path: "./fonts/BitlabsSansText-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-bitlabs-text",
  display: "swap",
  fallback: ["system-ui", "Segoe UI", "Arial", "sans-serif"],
});

export const bitlabsDisplay = localFont({
  src: [
    { path: "./fonts/BitlabsSansDisplay-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/BitlabsSansDisplay-Medium.woff2", weight: "500", style: "normal" },
    { path: "./fonts/BitlabsSansDisplay-Semibold.woff2", weight: "600", style: "normal" },
    { path: "./fonts/BitlabsSansDisplay-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-bitlabs-display",
  display: "swap",
  fallback: ["system-ui", "Segoe UI", "Arial", "sans-serif"],
});

/** Put on <html>: exposes --font-bitlabs-text and --font-bitlabs-display everywhere. */
export const bitlabsSans = `${bitlabsText.variable} ${bitlabsDisplay.variable}`;
