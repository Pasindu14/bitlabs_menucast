/**
 * Bitlabs fonts for Next.js (next/font/local).
 * Paths are relative to this file, so the folder works wherever you drop it.
 *
 *   Bitlabs Sans Text     -> body, UI, labels (under 20px)          --font-bitlabs-text
 *   Bitlabs Sans Display  -> headings, big numbers (20px and up)    --font-bitlabs-display
 *   Bitlabs Compact       -> tight spaces: tables, badges, sidebars --font-bitlabs-compact
 *   Bitlabs Mono          -> code, IDs, numbers that must line up   --font-bitlabs-mono
 *
 * Browsers only download the weights a page actually uses, so unused families cost nothing.
 */
import localFont from "next/font/local";

// next/font only accepts literal options, so the fallback list is written out in each family.

// next/font needs literal paths at build time, so each family is spelled out.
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

export const bitlabsCompact = localFont({
  src: [
    { path: "./fonts/BitlabsCompact-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/BitlabsCompact-Medium.woff2", weight: "500", style: "normal" },
    { path: "./fonts/BitlabsCompact-Semibold.woff2", weight: "600", style: "normal" },
    { path: "./fonts/BitlabsCompact-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-bitlabs-compact",
  display: "swap",
  fallback: ["system-ui", "Segoe UI", "Arial", "sans-serif"],
});

export const bitlabsMono = localFont({
  src: [
    { path: "./fonts/BitlabsMono-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/BitlabsMono-Medium.woff2", weight: "500", style: "normal" },
    { path: "./fonts/BitlabsMono-Semibold.woff2", weight: "600", style: "normal" },
    { path: "./fonts/BitlabsMono-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-bitlabs-mono",
  display: "swap",
  fallback: ["ui-monospace", "Cascadia Mono", "Consolas", "monospace"],
});

/** Put on <html>: exposes all four CSS variables. */
export const bitlabsFonts = [bitlabsText, bitlabsDisplay, bitlabsCompact, bitlabsMono].map((f) => f.variable).join(" ");

/** Same as bitlabsFonts (older name, kept so existing imports keep working). */
export const bitlabsSans = bitlabsFonts;
