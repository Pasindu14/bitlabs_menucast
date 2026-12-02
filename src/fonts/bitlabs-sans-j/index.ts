/**
 * Bitlabs Sans J for Next.js (next/font/local).
 * Bitlabs Sans letters sized like Jost: same lowercase height and line height at the same font-size,
 * so it drops in where Jost was used without moving the layout.
 * Paths are relative to this file, so the folder works wherever you drop it.
 */
import localFont from "next/font/local";

export const bitlabsJ = localFont({
  src: [
    { path: "./fonts/BitlabsSansJ-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/BitlabsSansJ-Medium.woff2", weight: "500", style: "normal" },
    { path: "./fonts/BitlabsSansJ-Semibold.woff2", weight: "600", style: "normal" },
    { path: "./fonts/BitlabsSansJ-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-bitlabs-j",
  display: "swap",
  fallback: ["system-ui", "Segoe UI", "Arial", "sans-serif"],
});
