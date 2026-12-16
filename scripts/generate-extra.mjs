// Builds all non-hero art: features, demo scenes, fleet, jetty, racers, marks, logos, seal and OG image.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { buildFeatures } from './extra/features.mjs';
import { buildDemo } from './extra/demo.mjs';
import { buildFleetAndJetty } from './extra/fleet-jetty.mjs';
import { buildRacers } from './extra/racers.mjs';
import { buildMarks } from './extra/marks.mjs';
import { buildLakeSprites } from './extra/lake.mjs';

await buildFeatures();
await buildDemo();
await buildFleetAndJetty();
await buildRacers();
await buildMarks();
await buildLakeSprites();

// Social preview image: the hero coast, cropped to 1200x630.
await sharp('public/assets/art/hero-desktop.png')
  .resize(1200, 630, { fit: 'cover', position: 'bottom' })
  .jpeg({ quality: 86, mozjpeg: true })
  .toFile('public/og.jpg');

// QA contact sheet (kept in _research, not shipped).
await mkdir('_research/art', { recursive: true });
const tiles = [
  'feature-1a', 'feature-1b', 'feature-2a', 'feature-2b', 'feature-3a', 'feature-3b',
  'demo-1', 'demo-2', 'demo-3', 'fleet-0', 'fleet-3', 'jetty', 'jetty-lit',
];
const composites = [];
let y = 0;
for (const name of tiles) {
  const meta = await sharp(`public/assets/art/${name}.png`).metadata();
  const w = meta.width >= 1000 ? 720 : 480;
  const h = Math.round((meta.height / meta.width) * w);
  const buf = await sharp(`public/assets/art/${name}.png`).resize(w, h, { kernel: 'lanczos3' }).png().toBuffer();
  composites.push({ input: buf, left: 12, top: y + 12 });
  y += h + 24;
}
await sharp({ create: { width: 744, height: y + 12, channels: 4, background: '#0b2417' } })
  .composite(composites).jpeg({ quality: 90 }).toFile('_research/art/contact-sheet.jpg');

// Sprites sheet
const spriteFiles = [];
for (let i = 1; i <= 13; i++) spriteFiles.push(`racer-${String(i).padStart(2, '0')}.png`);
for (let i = 1; i <= 8; i++) spriteFiles.push(`mark-${String(i).padStart(2, '0')}.png`);
spriteFiles.push('logo-light.png', 'logo-dark.png', 'seal.png');
const sComp = [];
let sx = 12;
for (const f of spriteFiles) {
  const buf = await sharp(`public/assets/art/${f}`).resize(64, 64, { kernel: 'nearest', fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const left = 12 + ((spriteFiles.indexOf(f)) % 12) * 74;
  const top = 12 + Math.floor((spriteFiles.indexOf(f)) / 12) * 74;
  sComp.push({ input: buf, left, top });
}
const sFns = ['logo-light', 'logo-dark', 'seal'];
await sharp({ create: { width: 908, height: 240, channels: 4, background: '#164a2b' } })
  .composite(sComp).png().toFile('_research/art/sprites-sheet.png');
console.log('extra art complete');
