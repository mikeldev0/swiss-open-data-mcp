// Raster icons are generated from the light SVG so the light mark stays the
// default everywhere; the dark SVG is only referenced for dark mode.
import { copyFile, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const svg = await readFile(new URL('../public/favicon-light.svg', import.meta.url));
const out = (name) => new URL(`../public/${name}`, import.meta.url);
const png = (/** @type {number} */ size) => sharp(svg, { density: 600 }).resize(size, size).png();

await png(180).toFile(out('apple-touch-icon.png').pathname);
await png(192).toFile(out('icon-192.png').pathname);
await png(512).toFile(out('icon-512.png').pathname);

const inner = await png(410).toBuffer();
await sharp({
  create: { width: 512, height: 512, channels: 4, background: '#ffffff' },
})
  .composite([{ input: inner, left: 51, top: 51 }])
  .png()
  .toFile(out('icon-maskable-512.png').pathname);

const sizes = [16, 32, 48];
const entries = [];
const images = [];
let offset = 6 + 16 * sizes.length;
for (const size of sizes) {
  const image = await png(size).toBuffer();
  const entry = Buffer.alloc(16);
  entry[0] = size;
  entry[1] = size;
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(image.length, 8);
  entry.writeUInt32LE(offset, 12);
  offset += image.length;
  entries.push(entry);
  images.push(image);
}
const header = Buffer.alloc(6);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
await writeFile(out('favicon.ico'), Buffer.concat([header, ...entries, ...images]));

// Directory reviewers need a stable demo URL; serve the README recording.
await copyFile(new URL('../docs/images/agent-demo.gif', import.meta.url), out('agent-demo.gif'));
