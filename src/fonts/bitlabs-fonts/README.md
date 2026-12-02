# Bitlabs fonts: add them to any repo

One folder, drop it in, done. Apple-style family, all open source (SIL OFL 1.1):

| Family | Like Apple's | Use for | CSS variable | Tailwind class |
| --- | --- | --- | --- | --- |
| **Bitlabs Sans Text** | SF Pro Text | body, UI, labels (under 20px) | `--font-bitlabs-text` | `font-sans` |
| **Bitlabs Sans Display** | SF Pro Display | headings, big numbers (20px+) | `--font-bitlabs-display` | `font-display` |
| **Bitlabs Compact** | SF Compact | tight spaces: tables, badges, sidebars, watch-size UI | `--font-bitlabs-compact` | `font-compact` |
| **Bitlabs Mono** | SF Mono | code, IDs, invoice numbers, anything that must line up | `--font-bitlabs-mono` | `font-mono` |

Every family has 400 Regular, 500 Medium, 600 Semibold and 700 Bold. The web files are Latin only, 13–20 KB each.
Browsers only download the weights a page actually uses, so the families you don't use cost nothing.

```
bitlabs-fonts/
  fonts/*.woff2        16 font files
  index.ts             Next.js loader (next/font/local)
  bitlabs-fonts.css    plain CSS for non-Next projects
```

---

## Next.js (App Router)

### 1. Copy the folder into the repo

Change the target path to your repo:

```powershell
Copy-Item -Recurse "E:\Github\my-font\kit\bitlabs-fonts" "E:\Github\YOUR-REPO\src\fonts\bitlabs-fonts"
```

Any location works, because `index.ts` uses paths relative to itself.

### 2. Load it in the root layout: `app/layout.tsx`

```tsx
import { bitlabsFonts } from "@/fonts/bitlabs-fonts"; // or a relative path like "../fonts/bitlabs-fonts"
import "./globals.css";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={bitlabsFonts}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
```

If you get `Can't resolve '@/fonts/...'`, your repo has no `@/` alias. Use the relative path instead.

### 3. Point Tailwind at it

**Tailwind v4** (`app/globals.css`):

```css
@import "tailwindcss";

@theme inline {
  --font-sans: var(--font-bitlabs-text);
  --font-display: var(--font-bitlabs-display);
  --font-compact: var(--font-bitlabs-compact);
  --font-mono: var(--font-bitlabs-mono);
}
```

**Tailwind v3** (`tailwind.config.ts`):

```ts
theme: {
  extend: {
    fontFamily: {
      sans: ["var(--font-bitlabs-text)"],
      display: ["var(--font-bitlabs-display)"],
      compact: ["var(--font-bitlabs-compact)"],
      mono: ["var(--font-bitlabs-mono)"],
    },
  },
},
```

**No Tailwind**:

```css
body { font-family: var(--font-bitlabs-text); }
h1, h2, h3 { font-family: var(--font-bitlabs-display); }
code, pre, kbd { font-family: var(--font-bitlabs-mono); }
```

### 4. Use it

```tsx
<h1 className="font-display text-5xl font-bold">Ship it.</h1>
<p className="text-[17px] leading-[22px]">Body text, Bitlabs Sans Text by default.</p>
<td className="font-compact text-sm">Colombo 07 · Route 14</td>
<code className="font-mono">INV-2026-00481</code>
```

**shadcn/ui** reads `--font-sans` and `--font-mono`, so its components pick these up after step 3.

---

## Vite, React, plain HTML, anything else

Copy the folder into your source or public files, then import the CSS once.

```ts
import "./fonts/bitlabs-fonts/bitlabs-fonts.css"; // e.g. in main.tsx
```

or in HTML:

```html
<link rel="stylesheet" href="/fonts/bitlabs-fonts/bitlabs-fonts.css">
```

Then use the four `var(--font-bitlabs-…)` variables, as in the no-Tailwind example above.

---

## Flutter and desktop apps

Use the full TTFs in `E:\Github\my-font\dist\`, not the web files. Double-click a TTF to install it on Windows.
For Flutter, add this to `pubspec.yaml`:

```yaml
flutter:
  fonts:
    - family: BitlabsSansText
      fonts:
        - asset: assets/fonts/BitlabsSansText-Regular.ttf
        - asset: assets/fonts/BitlabsSansText-Medium.ttf
          weight: 500
        - asset: assets/fonts/BitlabsSansText-Semibold.ttf
          weight: 600
        - asset: assets/fonts/BitlabsSansText-Bold.ttf
          weight: 700
```

Repeat the block for `BitlabsSansDisplay`, `BitlabsCompact` and `BitlabsMono`.

---

## Apple's sizes (iOS default) to copy the hierarchy

| Style | Size / line height | Weight | Family |
| --- | --- | --- | --- |
| Large Title | 34 / 41 | Regular (Bold for emphasis) | Display |
| Title 1 | 28 / 34 | Regular | Display |
| Title 2 | 22 / 28 | Regular | Display |
| Title 3 | 20 / 25 | Regular | Display |
| Headline | 17 / 22 | Semibold | Text |
| Body | 17 / 22 | Regular | Text |
| Callout | 16 / 21 | Regular | Text |
| Subhead | 15 / 20 | Regular | Text |
| Footnote | 13 / 18 | Regular | Text |
| Caption 1 / 2 | 12 / 16 and 11 / 13 | Regular | Text |

## Tips

- **Sinhala or Tamil text** falls back to the system font, because the web files are Latin only.
- **Bitlabs Mono** covers Latin only, even in the desktop TTFs, because its source was a Latin build.
- **Updating the fonts:** run `E:\Github\my-font\.venv\Scripts\python E:\Github\my-font\apple_style.py`. It refreshes this kit too; then copy the folder into the repo again.

## License

- **Bitlabs Sans** and **Bitlabs Compact** are modified from **Inter**, Copyright 2016 The Inter Project Authors (https://github.com/rsms/inter).
- **Bitlabs Mono** is modified from **Geist Mono**, Copyright 2024 The Geist Project Authors (https://github.com/vercel/geist-font).

Both are licensed under the SIL Open Font License 1.1 (https://openfontlicense.org).
You can use them on any website or app, commercial projects included. Keep the copyright info inside the font files,
and don't sell the font files on their own.
