// Converts videos to a profile nearly every TV decodes: 1080p max, H.264 High, yuv420p, AAC, faststart MP4.
// Usage: npm run optimize -- <file|folder> [more...] [--out optimized] [--no-audio]
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = name => { const i = args.indexOf(name); if (i === -1) return false; args.splice(i, 1); return true; };
const noAudio = flag('--no-audio');
const outIndex = args.indexOf('--out');
const outDir = outIndex === -1 ? 'optimized' : args.splice(outIndex, 2)[1];
if (!args.length) { console.error('Usage: npm run optimize -- <file|folder> [--out dir] [--no-audio]'); process.exit(1); }
if (spawnSync('ffmpeg', ['-version']).error) { console.error('FFmpeg was not found. Install it (for example: winget install Gyan.FFmpeg) and reopen the terminal.'); process.exit(1); }

const videos = /\.(mp4|mov|m4v|mkv|webm|avi)$/i;
const files = args.flatMap(input => statSync(input).isDirectory() ? readdirSync(input).filter(f => videos.test(f)).map(f => path.join(input, f)) : [input]);
mkdirSync(outDir, { recursive: true });
let failed = 0;
for (const file of files) {
  const target = path.join(outDir, `${path.parse(file).name}.mp4`);
  console.log(`Converting ${file}`);
  const result = spawnSync('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error', '-stats', '-i', file,
    // Never upscale; keep aspect ratio; even dimensions; at most 30 fps.
    '-vf', "scale='min(1920,iw)':'min(1080,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,fps='min(30,source_fps)'",
    '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.1', '-pix_fmt', 'yuv420p', '-crf', '23', '-preset', 'medium', '-maxrate', '12M', '-bufsize', '24M',
    ...(noAudio ? ['-an'] : ['-c:a', 'aac', '-b:a', '128k', '-ac', '2']),
    '-movflags', '+faststart', target,
  ], { stdio: 'inherit' });
  if (result.status !== 0) { failed++; console.error(`Failed: ${file}`); continue; }
  const before = statSync(file).size, after = statSync(target).size;
  console.log(`  -> ${target} (${(before / 1048576).toFixed(1)} MB to ${(after / 1048576).toFixed(1)} MB)${after > 100 * 1048576 ? '  WARNING: over the 100 MB upload limit' : ''}`);
}
process.exit(failed ? 1 : 0);
