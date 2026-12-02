# Bitlabs Sans: add it to any repo

One folder, drop it in, done. Apple-style sans in two cuts:

| Cut | Use for | CSS variable |
| --- | --- | --- |
| **Bitlabs Sans Text** | body, UI, labels (under 20px) | `--font-bitlabs-text` |
| **Bitlabs Sans Display** | headings, big numbers (20px and up) | `--font-bitlabs-display` |

Weights: 400 Regular, 500 Medium, 600 Semibold, 700 Bold. Latin only, about 20 KB per file.

```
bitlabs-sans/
  fonts/*.woff2        8 font files
  index.ts             Next.js loader (next/font/local)
  bitlabs-sans.css     plain CSS for non-Next projects
```

---

## Next.js (App Router)

### 1. Copy the folder into the repo

Put it next to your `layout.tsx` folder: `app/` or `src/app/`. Change the target path to your repo:

```powershell
Copy-Item -Recurse "E:\Github\my-font\kit\bitlabs-sans" "E:\Github\YOUR-REPO\src\fonts\bitlabs-sans"
```

Any location works. `index.ts` uses paths relative to itself.

### 2. Load it in the root layout: `app/layout.tsx`

```tsx
import { bitlabsSans } from "@/fonts/bitlabs-sans"; // or a relative path like "../fonts/bitlabs-sans"
import "./globals.css";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={bitlabsSans}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
```

If your repo has no `@/` alias, use the relative path.

### 3. Point Tailwind at it

**Tailwind v4** (`app/globals.css`):

```css
@import "tailwindcss";

@theme inline {
  --font-sans: var(--font-bitlabs-text);
  --font-display: var(--font-bitlabs-display);
}
```

**Tailwind v3** (`tailwind.config.ts`):

```ts
theme: {
  extend: {
    fontFamily: {
      sans: ["var(--font-bitlabs-text)"],
      display: ["var(--font-bitlabs-display)"],
    },
  },
},
```

**No Tailwind**:

```css
body { font-family: var(--font-bitlabs-text); }
h1, h2, h3, .display { font-family: var(--font-bitlabs-display); }
```

### 4. Use it

```tsx
<h1 className="font-display text-5xl font-bold">Ship it.</h1>   {/* Display */}
<p className="text-[17px] leading-[22px]">Body text.</p>          {/* Text, by default */}
```

**shadcn/ui** reads `--font-sans`, so its components pick up Bitlabs Sans automatically after step 3.

---

## Vite, React, plain HTML, anything else

Copy the folder into your source or public files, then import the CSS once.

```ts
import "./fonts/bitlabs-sans/bitlabs-sans.css"; // e.g. in main.tsx
```

or in HTML:

```html
<link rel="stylesheet" href="/fonts/bitlabs-sans/bitlabs-sans.css">
```

Then use `font-family: var(--font-bitlabs-text)` and `var(--font-bitlabs-display)`, as in the no-Tailwind example above.

---

## Flutter

Use the full TTFs in `E:\Github\my-font\dist\`, not the web files. In `pubspec.yaml`:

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

Do the same for `BitlabsSansDisplay`.

---

## Apple's sizes (iOS default) to copy the hierarchy

| Style | Size / line height | Weight | Cut |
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

- **Unused weights cost nothing.** Browsers only download the weights a page actually uses, so it's fine to keep all four.
- **Sinhala or Tamil text** falls back to the system font, because these web files are Latin only.
- **Updating the font:** run `E:\Github\my-font\.venv\Scripts\python E:\Github\my-font\apple_style.py`, which refreshes this kit too. Then copy the folder into the repo again.

## License

Bitlabs Sans is a modified version of **Inter**, Copyright 2016 The Inter Project Authors (https://github.com/rsms/inter),
licensed under the SIL Open Font License 1.1 (https://openfontlicense.org).
You can use it on any website or app, commercial projects included. Keep the copyright info inside the font files,
and don't sell the font files on their own.
