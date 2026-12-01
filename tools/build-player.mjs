// Builds public/player from player-src. Output is transpiled for LG webOS 5+ (Chromium 68) so syntax such as
// optional chaining works on older TVs. Edit player-src/, never public/player/ (it is overwritten).
import { transform } from 'esbuild';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const src = new URL('../player-src/', import.meta.url), out = new URL('../public/player/', import.meta.url);
const target = 'chrome68';
await mkdir(out, { recursive: true });
const banner = '/* GENERATED from player-src by tools/build-player.mjs. Do not edit. */\n';
for (const file of ['player.js', 'schedule.js', 'sw.js', 'polyfills.js']) {
  const { code } = await transform(await readFile(new URL(file, src), 'utf8'), { loader: 'js', target, charset: 'utf8' });
  await writeFile(new URL(file, out), banner + code);
}
// mp4box.js (BSD-3-Clause) lets the player feed cached MP4 files to TVs that cannot play them from a file or blob URL.
const mp4box = await transform(await readFile(new URL('../node_modules/mp4box/dist/mp4box.all.min.js', import.meta.url), 'utf8'), { loader: 'js', target, charset: 'utf8', legalComments: 'inline' });
await writeFile(new URL('mp4box.js', out), banner + mp4box.code);
const css = await transform(await readFile(new URL('player.css', src), 'utf8'), { loader: 'css', target, minify: false });
await writeFile(new URL('player.css', out), banner + css.code);
for (const file of ['index.html', 'manifest.webmanifest', 'icon.svg', 'logo.png']) await copyFile(new URL(file, src), new URL(file, out));
console.log(`Player built for ${target}.`);
