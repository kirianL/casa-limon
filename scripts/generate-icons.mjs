// Pixel app icons for the PWA: the same 16x16 lemon-and-house mark as
// public/favicon.svg, drawn block by block on the brand green so every icon
// stays sharp at any size. Run with `npm run icons`.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public/icons");

const BG = [0x16, 0x4a, 0x2b];
// [x, y, width, height, fill] in the 16x16 grid of favicon.svg
const SHAPE = [
  [10, 2, 4, 4, "#f6c453"],
  [11, 1, 2, 1, "#f6c453"],
  [11, 6, 2, 1, "#f6c453"],
  [9, 3, 1, 2, "#f6c453"],
  [14, 3, 1, 2, "#f6c453"],
  [5, 5, 5, 1, "#e8623f"],
  [4, 6, 7, 1, "#e8623f"],
  [3, 7, 9, 1, "#e8623f"],
  [4, 8, 7, 6, "#fefefe"],
  [5, 9, 2, 2, "#164a2b"],
  [8, 9, 2, 2, "#164a2b"],
  [6, 12, 3, 2, "#08130d"],
  [3, 14, 9, 1, "#08130d"],
];

const parseHex = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function render(size, block) {
  const grid = 16 * block;
  const offset = Math.floor((size - grid) / 2);
  const buffer = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i += 1) {
    buffer[i * 4] = BG[0];
    buffer[i * 4 + 1] = BG[1];
    buffer[i * 4 + 2] = BG[2];
    buffer[i * 4 + 3] = 255;
  }
  for (const [x, y, w, h, hex] of SHAPE) {
    const [r, g, b] = parseHex(hex);
    for (let dy = 0; dy < h * block; dy += 1) {
      for (let dx = 0; dx < w * block; dx += 1) {
        const px = offset + x * block + dx;
        const py = offset + y * block + dy;
        const at = (py * size + px) * 4;
        buffer[at] = r;
        buffer[at + 1] = g;
        buffer[at + 2] = b;
      }
    }
  }
  return sharp(buffer, { raw: { width: size, height: size, channels: 4 } }).png({ compressionLevel: 9 }).toBuffer();
}

await mkdir(outDir, { recursive: true });

const targets = [
  ["icon-192.png", 192, 12],
  ["icon-512.png", 512, 32],
  ["icon-maskable-512.png", 512, 16],
  ["apple-touch-icon.png", 180, 11],
];

for (const [name, size, block] of targets) {
  const png = await render(size, block);
  await writeFile(join(outDir, name), png);
  console.log(`${name} ${size}x${size} block=${block} ${png.length} bytes`);
}
