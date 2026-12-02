# Bitlabs Sans J: add it to any repo

**Bitlabs Sans** letters (the Apple-style, SF Pro-like design) sized like **Jost**.
At the same font-size it has Jost's lowercase height (0.460 em) and line height (1.445 em),
so you can swap Jost for it and nothing moves up or down.

| | Jost | Bitlabs Sans J |
| --- | --- | --- |
| Lowercase height | 0.460 em | 0.460 em, the same |
| Line height | 1.445 em | 1.445 em, the same |
| Line length | | about 6% shorter at Regular, 12% at Bold |
| Capitals | 0.700 em | 0.613 em, a bit smaller |

Weights: 400 Regular, 500 Medium, 600 Semibold, 700 Bold. Latin only, about 20 KB per file.

```
bitlabs-sans-j/
  fonts/*.woff2         4 font files
  index.ts              Next.js loader (next/font/local)
  bitlabs-sans-j.css    plain CSS for non-Next projects
```

---

## Next.js (App Router)

### 1. Copy the folder into the repo

Change the target path to your repo:

```powershell
Copy-Item -Recurse "E:\Github\my-font\kit\bitlabs-sans-j" "E:\Github\YOUR-REPO\src\fonts\bitlabs-sans-j"
```

### 2. Load it in `app/layout.tsx`

```tsx
import { bitlabsJ } from "@/fonts/bitlabs-sans-j"; // or a relative path like "../fonts/bitlabs-sans-j"
import "./globals.css";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={bitlabsJ.variable}>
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
  --font-sans: var(--font-bitlabs-j);
}
```

**Tailwind v3** (`tailwind.config.ts`):

```ts
theme: { extend: { fontFamily: { sans: ["var(--font-bitlabs-j)"] } } },
```

**No Tailwind**:

```css
body { font-family: var(--font-bitlabs-j); }
```

### Replacing Jost in an existing repo

1. Remove the Jost import, e.g. `import { Jost } from "next/font/google"`, plus its `Jost({...})` call and className.
2. Add `bitlabsJ.variable` to `<html>` as shown in step 2.
3. Search the repo for `Jost` and `--font-jost`, and point them at `var(--font-bitlabs-j)`.
4. Keep every font size as it is. That's the point of the J version.

---

## Vite, React, plain HTML, anything else

```ts
import "./fonts/bitlabs-sans-j/bitlabs-sans-j.css"; // e.g. in main.tsx
```

```css
body { font-family: var(--font-bitlabs-j); }
```

## Desktop and Flutter

The full TTFs are `E:\Github\my-font\dist\BitlabsSansJ-*.ttf`. Double-click one to install it on Windows; it shows up
as **Bitlabs Sans J**. For Flutter, use those TTFs with `family: BitlabsSansJ` in `pubspec.yaml`.

## Want the whole family?

`kit/bitlabs-fonts` contains Bitlabs Sans J plus Sans Text, Sans Display, Compact and Mono in one folder.

## License

Modified from **Inter**, Copyright 2016 The Inter Project Authors (https://github.com/rsms/inter), under the SIL Open
Font License 1.1 (https://openfontlicense.org). It uses only Jost's size measurements, none of its letter shapes.
You can use it in any website or app, commercial projects included. Keep the copyright info inside the font files,
and don't sell the font files on their own.
