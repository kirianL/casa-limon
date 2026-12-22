// Cultural marks, brand emblem and editorial seal. Original pixel art.
// The 8 field marks represent authentic, recognizable icons of each Caribbean
// place in Limón, Costa Rica. Authored at 32x32 logical pixels with 8 smooth
// frames per mark so hover playback feels fluid while remaining crisp pixel art.
// Exports:
//   - mark-01.png .. mark-08.png       (frame 0, 32x32 @ 3x = 96x96)
//   - mark-01-sheet.png .. mark-08-sheet.png (8-frame strip, 256x32 @ 3x = 768x96)
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { Raster, rgb, savePNG } from '../pixel.mjs';
import { record, bakeOps } from '../core/lit.mjs';

const OUT = 'public/assets/art';
const W = rgb('#FFFFFF');
const CREAM = rgb('#FFF6DE');
const B3 = rgb('#9CC7A8');
const SUN = rgb('#FFE6A0');
const MANGO = rgb('#F3AE4B');
const CORAL = rgb('#F06B4D');
const OCEAN = rgb('#164A2B');
const TIDE = rgb('#103A22');
const NAVY = rgb('#0A2817');

// Unified high-contrast palette tuned to pop on #164A2B forest green.
const PAL = {
  '.': null,
  // Outlines & deep shadows
  'k': rgb('#08130D'),
  'n': rgb('#0A2817'),
  // Coral / Red / Terracotta
  'p': rgb('#FF9D7D'),
  'r': rgb('#F06B4D'),
  'R': rgb('#C94A36'),
  'd': rgb('#7A281D'),
  // Sun / Gold / Thatch / Amber
  'y': rgb('#FFE6A0'),
  'Y': rgb('#F3AE4B'),
  'a': rgb('#C9912F'),
  'o': rgb('#96651F'),
  // Whites / Cream / Mist / Sand
  'w': rgb('#FFFFFF'),
  'c': rgb('#FFF6DE'),
  'm': rgb('#D2E6D5'),
  's': rgb('#E0C69C'),
  'S': rgb('#B89668'),
  // Caribbean Sea / Reef Turquoise / APM & INCOFER Blue
  'Q': rgb('#9CE8E2'), // bright sea foam cyan
  'q': rgb('#4FC3C8'), // vivid Caribbean turquoise
  'A': rgb('#6BC4F0'), // bright sky blue (APM crane / INCOFER trim)
  'B': rgb('#2E8BC0'), // classic APM / INCOFER blue
  'D': rgb('#1A5276'), // deep blue shade
  // Lush Greens / Tortuguero Turtle / Talamanca Mountains
  'l': rgb('#9CC7A8'), // pale leaf / mist green
  't': rgb('#63A678'), // bright hill / scute lit
  'g': rgb('#4C9F72'), // mid teal green
  'G': rgb('#2F6B3A'), // forest leaf green
  'e': rgb('#1B4426'), // deep mountain shadow
  // Wood / Cacao / Clay
  'u': rgb('#C79A6E'), // warm light wood / thatch lit
  'U': rgb('#A07758'), // medium cedar / thatch
  'b': rgb('#7A5A4A'), // dark wood
  'v': rgb('#5C4A46'), // deep bark / cord
  'h': rgb('#E07E3A'), // ripe cacao highlight
  'H': rgb('#B85A2A'), // cacao mid / terracotta clay
  'x': rgb('#7A3B1E'), // cacao deep
  // Steel / Iron
  'i': rgb('#C1D2C6'),
  'I': rgb('#9AAB9E'),
  'z': rgb('#5A6B60'),
  'Z': rgb('#414F47'),
  'f': rgb('#2B3530'),
};

const SIZE = 32;
const FRAMES = 8;
const SCALE = 3;

function blank() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill('.'));
}
function plot(buf, x, y, ch) {
  x = Math.round(x);
  y = Math.round(y);
  if (x >= 0 && y >= 0 && x < SIZE && y < SIZE && ch) buf[y][x] = ch;
}
function line(buf, x0, y0, x1, y1, ch) {
  x0 = Math.round(x0); y0 = Math.round(y0);
  x1 = Math.round(x1); y1 = Math.round(y1);
  let dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
  let dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    plot(buf, x0, y0, ch);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}
function rect(buf, x, y, w, h, ch) {
  for (let yy = Math.round(y); yy < Math.round(y + h); yy++) {
    for (let xx = Math.round(x); xx < Math.round(x + w); xx++) plot(buf, xx, yy, ch);
  }
}
function ellipse(buf, cx, cy, rx, ry, ch) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) plot(buf, x, y, ch);
    }
  }
}
function outline(buf, ch = 'k') {
  const copy = buf.map((r) => r.slice());
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (copy[y][x] !== '.') continue;
      const hit =
        (x > 0 && copy[y][x - 1] !== '.') ||
        (x + 1 < SIZE && copy[y][x + 1] !== '.') ||
        (y > 0 && copy[y - 1][x] !== '.') ||
        (y + 1 < SIZE && copy[y + 1][x] !== '.');
      if (hit) buf[y][x] = ch;
    }
  }
}
function toRaster(buf) {
  const r = new Raster(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const ch = buf[y][x];
      if (!(ch in PAL)) throw new Error(`Unknown palette key "${ch}" at (${x},${y})`);
      const col = PAL[ch];
      if (col) r.set(x, y, col);
    }
  }
  return r;
}

// ---------------------------------------------------------------------------
// 1. CAHUITA — Perezoso de Tres Dedos (big clear adorable face!)
//    Head is front-facing, wide, centered and well-separated from the branch.
// ---------------------------------------------------------------------------
function makeCahuita(f) {
  const b = blank();
  const t = (f / FRAMES) * Math.PI * 2;
  const sway = Math.round(Math.sin(t) * 0.9);
  const blink = f === 4;

  // Clean slim diagonal branch high at the top (plenty of air above face!)
  line(b, 2, 5, 29, 7, 'b');
  line(b, 2, 6, 29, 8, 'v');
  line(b, 2, 4, 29, 6, 'U');
  // Small fresh green leaf clusters on the ends
  const leafOff = Math.round(Math.sin(t + 0.8) * 0.6);
  ellipse(b, 5, 3 + leafOff, 2.5, 1.1, 'g');
  plot(b, 4, 3 + leafOff, 't');
  ellipse(b, 27, 5 - leafOff, 2.7, 1.2, 'g');
  plot(b, 26, 4 - leafOff, 'l');

  const bx = 15 + sway;

  // Two slender arms reaching cleanly up to grip the branch (wide apart!)
  // Left arm
  line(b, bx - 6, 15, 9, 6, 'U');
  line(b, bx - 5, 16, 10, 7, 'u');
  // Pale 3-toed claws over branch
  plot(b, 8, 3, 'c'); plot(b, 9, 3, 'c'); plot(b, 10, 3, 'c');
  // Right arm
  line(b, bx + 6, 15, 21, 7, 'b');
  line(b, bx + 5, 16, 20, 8, 'U');
  plot(b, 20, 4, 'c'); plot(b, 21, 4, 'c'); plot(b, 22, 4, 'c');

  // Round fluffy body tucked behind/below the big cute head
  ellipse(b, bx, 21.5, 6.8, 4.6, 'b');
  ellipse(b, bx, 21.0, 5.8, 3.8, 'U');
  ellipse(b, bx, 20.5, 4.2, 2.6, 'u');
  // Little legs gripping branch subtly on sides? No — keep silhouette super clean!
  // Cute shaggy belly edge
  for (let x = -3; x <= 3; x += 2) plot(b, bx + x, 25, 's');

  // BIG, unmistakable, super-readable front-facing sloth head!
  const hx = bx;
  const hy = 15;
  // Brown fuzzy outer head cap
  ellipse(b, hx, hy, 6.8, 5.4, 'U');
  ellipse(b, hx, hy - 1.2, 5.8, 3.6, 'u');
  // Wide bright cream face mask (11px wide × 8px tall — crystal clear at 72px!)
  ellipse(b, hx, hy + 0.5, 5.2, 3.8, 'c');
  ellipse(b, hx, hy, 4.6, 3.0, 'w');

  // Widely spaced dark teardrop eye patches (2x2 each, 4px apart!)
  // Left patch
  rect(b, hx - 4, hy - 1, 2, 2, 'b');
  plot(b, hx - 4, hy + 1, 'v');
  // Right patch
  rect(b, hx + 2, hy - 1, 2, 2, 'b');
  plot(b, hx + 3, hy + 1, 'v');

  // Crisp clear eyes (gentle sleepy blink on frame 4!)
  if (blink) {
    line(b, hx - 4, hy, hx - 3, hy, 'k');
    line(b, hx + 2, hy, hx + 3, hy, 'k');
  } else {
    plot(b, hx - 3, hy - 1, 'k');
    plot(b, hx - 4, hy - 1, 'k'); // cute horizontal sleepy eye
    plot(b, hx + 2, hy - 1, 'k');
    plot(b, hx + 3, hy - 1, 'k');
  }

  // Cute round button nose centered low
  rect(b, hx - 1, hy + 1, 2, 1, 'k');
  // Gentle happy sloth smile beneath nose!
  plot(b, hx - 2, hy + 2, 'b');
  line(b, hx - 1, hy + 3, hx + 1, hy + 3, 'b');
  plot(b, hx + 2, hy + 2, 'b');

  // Soft warm sparkle
  if (f === 1 || f === 2) plot(b, 4, 14, 'y');
  if (f === 6 || f === 7) plot(b, 27, 15, 'y');

  outline(b, 'k');
  return toRaster(b);
}

// ---------------------------------------------------------------------------
// 2. PUERTO VIEJO — Ola de Salsa Brava (ONE pure, bold, iconic curling wave!)
//    Zero cluttered overlap — crisp deep-blue to turquoise barrel + white foam.
// ---------------------------------------------------------------------------
function makePuertoViejo(f) {
  const b = blank();
  const t = (f / FRAMES) * Math.PI * 2;
  const curlShift = Math.round(Math.sin(t) * 1.1);
  const sprayShift = Math.round(Math.cos(t) * 1.2);

  // Classic iconic Hokusai / Salsa Brava curling Caribbean wave sweeping right-to-left!
  // Broad solid ocean base
  for (let x = 3; x <= 28; x++) {
    const baseH = 21 + Math.round(Math.sin((x + f * 1.5) * 0.45) * 1.0);
    for (let y = baseH; y <= 26; y++) {
      if (y === baseH) plot(b, x, y, 'q');
      else if (y >= 25) plot(b, x, y, 'D');
      else plot(b, x, y, 'B');
    }
  }

  // Sweeping left ramp curving upward into the towering crest
  for (let y = 7; y <= 22; y++) {
    const u = (y - 7) / 15; // 0 at crest, 1 at base
    const leftEdge = Math.round(13 - Math.pow(u, 0.75) * 10);
    const rightEdge = Math.round(25 - Math.pow(1 - u, 1.3) * 10);
    for (let x = leftEdge; x <= rightEdge; x++) {
      if (x < 3 || x > 28) continue;
      // Carve hollow curling barrel tunnel on the right side!
      const dx = x - (20.5 + curlShift * 0.3);
      const dy = y - 16.5;
      if (dx * dx + dy * dy < 16) continue;
      // Vivid ocean gradient: deep blue bottom -> turquoise mid -> bright cyan rim
      let col = 'B';
      if (y <= 11 || x <= leftEdge + 2) col = 'q';
      if (y <= 9 || x === leftEdge) col = 'Q';
      if (y >= 20) col = 'D';
      plot(b, x, y, col);
    }
  }

  // Graceful white foam lines sweeping inside the wave face (animated!)
  for (let i = 0; i < 6; i++) {
    const u = i / 5;
    const fx = 5 + u * 11 + Math.sin(t + i) * 0.6;
    const fy = 21 - u * 10;
    plot(b, fx, fy, 'Q');
    if (i % 2 === 0) plot(b, fx + 1, fy, 'w');
  }

  // Thick, unmistakable curling WHITE foaming crest overhanging the barrel!
  const crestPts = [
    [13, 7], [15, 6], [18, 6], [21, 7], [23, 9], [25, 11],
  ];
  for (let i = 0; i < crestPts.length; i++) {
    const [cx, cy] = crestPts[i];
    const ox = cx + (i >= 3 ? curlShift * 0.6 : 0);
    const oy = cy + Math.round(Math.sin(t + i * 0.8) * 0.6);
    ellipse(b, ox, oy, 2.0, 1.6, i >= 2 ? 'w' : 'Q');
  }
  // White curling lip claws plunging forward!
  ellipse(b, 25 + curlShift * 0.5, 13, 1.6, 1.4, 'w');
  plot(b, 24 + curlShift * 0.5, 15, 'Q');
  plot(b, 26 + curlShift * 0.5, 14, 'w');

  // Crisp flying sea spray droplets
  plot(b, 27 + (f % 2), 9 + sprayShift * 0.4, 'w');
  plot(b, 22, 4 + (f % 2), 'Q');
  plot(b, 10, 8 + (f % 3 === 0 ? -1 : 0), 'w');

  outline(b, 'k');
  return toRaster(b);
}

// ---------------------------------------------------------------------------
// 3. TALAMANCA — Cordillera de Talamanca, Luna Creciente, Niebla y Río
// ---------------------------------------------------------------------------
function makeTalamanca(f) {
  const b = blank();
  const t = (f / FRAMES) * Math.PI * 2;

  // Crescent golden moon in upper-left sky with gentle glow
  const mx = 7, my = 7;
  if (f >= 2 && f <= 5) {
    plot(b, mx - 3, my, 'a');
    plot(b, mx + 3, my, 'a');
    plot(b, mx, my - 3, 'a');
    plot(b, mx, my + 3, 'a');
  }
  ellipse(b, mx, my, 2.8, 2.8, 'Y');
  ellipse(b, mx - 0.5, my - 0.5, 2.2, 2.2, 'y');
  // Carve crescent
  ellipse(b, mx + 1.3, my - 0.8, 2.0, 2.0, '.');

  // Staggered twinkling stars
  const stars = [
    [14, 4, 0], [19, 3, 2], [24, 6, 4], [12, 8, 6], [26, 10, 1],
  ];
  for (const [sx, sy, phase] of stars) {
    const d = (f - phase + FRAMES) % FRAMES;
    if (d === 0 || d === 1) plot(b, sx, sy, 'w');
    else if (d === 2 || d === 7) plot(b, sx, sy, 'y');
    else if (d === 3) plot(b, sx, sy, 'l');
  }

  // Far tall ridge (Kamuk / Chirripó crest)
  for (let y = 7; y <= 25; y++) {
    const span = Math.round((y - 7) * 0.66);
    for (let x = 19 - span; x <= 19 + span; x++) {
      if (x < 3 || x > 28) continue;
      plot(b, x, y, x < 19 ? 'g' : 'e');
    }
  }
  // Moonlit crest edge
  line(b, 19, 7, 13, 16, 'l');
  plot(b, 19, 7, 'w');
  plot(b, 18, 8, 'm'); plot(b, 19, 8, 'm');

  // Mid peak (left)
  for (let y = 12; y <= 25; y++) {
    const span = Math.round((y - 12) * 0.86);
    for (let x = 9 - span; x <= 9 + span; x++) {
      if (x < 3 || x > 28) continue;
      plot(b, x, y, x < 9 ? 't' : 'G');
    }
  }
  line(b, 9, 12, 3, 20, 'l');
  plot(b, 9, 12, 'c');

  // Front foothill (right)
  for (let y = 17; y <= 25; y++) {
    const span = Math.round((y - 17) * 0.9);
    for (let x = 23 - span; x <= 23 + span; x++) {
      if (x < 3 || x > 28) continue;
      plot(b, x, y, x < 23 ? 'G' : 'e');
    }
  }

  // Winding turquoise mountain river emerging from valley
  for (let y = 19; y <= 26; y++) {
    const rx = 15 + Math.sin((y - 19) * 0.8) * 2.2;
    const rw = (y - 18) * 0.35;
    for (let x = Math.round(rx - rw); x <= Math.round(rx + rw); x++) {
      const shimmer = (y + f) % 3 === 0;
      plot(b, x, y, shimmer ? 'Q' : 'q');
    }
  }

  // Smooth drifting cloud-forest mist ribbon (8-step horizontal loop)
  const drift = Math.round(Math.sin(t) * 3.0);
  for (let x = 6 + drift; x <= 14 + drift; x++) {
    plot(b, x, 16, 'm');
    if (x >= 8 + drift && x <= 12 + drift) plot(b, x, 15, 'w');
  }
  for (let x = 18 - drift; x <= 25 - drift; x++) {
    plot(b, x, 14, 'm');
    if (x >= 20 - drift && x <= 23 - drift) plot(b, x, 13, 'c');
  }

  // Valley base terrace
  rect(b, 3, 25, 26, 2, 'G');
  for (let x = 3; x <= 28; x++) {
    plot(b, x, 26, 'e');
  }

  outline(b, 'k');
  return toRaster(b);
}

// ---------------------------------------------------------------------------
// 4. MATINA — Un solo banano maduro en curva clásica (silueta icónica 100% clara)
//    Zero overlapping bananas: a single bold golden crescent reads in 0.05s.
// ---------------------------------------------------------------------------
const BANANA_GRID = [
  '......................GG',
  '.....................GGG',
  '.....................bG.',
  '....................bb..',
  '...................yY...',
  '..................yyYa..',
  '.................wyYaa..',
  '................wyYYa...',
  '...............wyYYa....',
  '..............wyyYYa....',
  '............wwyyYYa.....',
  '..........wwyyyYYaa.....',
  '..k.....wwyyyYYYaa......',
  '.bbwwwyyyyyYYYaaa.......',
  '..bYYYYYYYYYYaaa........',
  '...aYYYYYYaaaa..........',
  '.....aaaaaa.............',
];

function stamp(buf, ox, oy, rows) {
  for (let y = 0; y < rows.length; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      const ch = rows[y][x];
      if (ch !== '.') plot(buf, ox + x, oy + y, ch);
    }
  }
}

function makeMatina(f) {
  const b = blank();
  const t = (f / FRAMES) * Math.PI * 2;
  const bob = Math.round(Math.sin(t) * 1.1);

  // Single iconic bold golden banana centered cleanly on the 32x32 canvas
  stamp(b, 4, 8 + bob, BANANA_GRID);

  // Subtle traveling golden glint sparkle above the inner curve
  if (f === 1 || f === 2) plot(b, 12, 11 + bob, 'w');
  if (f === 5 || f === 6) plot(b, 16, 8 + bob, 'y');

  outline(b, 'k');
  return toRaster(b);
}

// ---------------------------------------------------------------------------
// 5. TORTUGUERO — Tortuga Marina (HIGH-CONTRAST warm golden-brown carapace!)
//    Top-down 3/4 view so all 4 flippers, head & patterned shell POP off #164A2B!
// ---------------------------------------------------------------------------
function makeTortuguero(f) {
  const b = blank();
  const t = (f / FRAMES) * Math.PI * 2;
  const bob = Math.round(Math.sin(t) * 1.0);
  const flap = Math.sin(t);
  const cx = 16;
  const cy = 16 + bob;

  // Back flippers (warm cream-sand so they stand out sharply!)
  const rOff = Math.round(Math.sin(t + 1.5) * 1.0);
  ellipse(b, cx - 5, cy + 8 + rOff, 2.2, 3.0, 'S');
  ellipse(b, cx - 5.2, cy + 7.5 + rOff, 1.4, 2.0, 'c');
  ellipse(b, cx + 5, cy + 8 - rOff, 2.2, 3.0, 'S');
  ellipse(b, cx + 5.2, cy + 7.5 - rOff, 1.4, 2.0, 'c');

  // Iconic wide sweeping FRONT FLIPPERS (classic top-down sea turtle silhouette!)
  const fy = Math.round(flap * 2.8);
  // Left wing-like flipper
  line(b, cx - 6, cy - 2, cx - 12, cy - 3 + fy, 's');
  line(b, cx - 5, cy - 1, cx - 11, cy - 1 + fy, 'S');
  ellipse(b, cx - 10.5, cy - 2.0 + fy, 3.8, 1.7, 's');
  ellipse(b, cx - 10.0, cy - 2.5 + fy, 2.6, 1.0, 'c');
  // Right wing-like flipper
  line(b, cx + 6, cy - 2, cx + 12, cy - 3 + fy, 's');
  line(b, cx + 5, cy - 1, cx + 11, cy - 1 + fy, 'S');
  ellipse(b, cx + 10.5, cy - 2.0 + fy, 3.8, 1.7, 's');
  ellipse(b, cx + 10.0, cy - 2.5 + fy, 2.6, 1.0, 'c');

  // Friendly sea turtle head reaching upward (pale cream-sand, huge contrast!)
  ellipse(b, cx, cy - 9.0, 2.8, 3.2, 's');
  ellipse(b, cx, cy - 9.5, 2.0, 2.4, 'c');
  plot(b, cx - 2, cy - 10, 'k');
  plot(b, cx + 2, cy - 10, 'k');
  plot(b, cx, cy - 11, 'w');

  // High-contrast warm golden-amber-brown shell (never camouflages in green!)
  ellipse(b, cx, cy + 0.5, 7.2, 8.6, 'c'); // pale cream outer rim border
  ellipse(b, cx, cy + 0.5, 6.2, 7.6, 'x'); // deep dark amber rim
  ellipse(b, cx, cy, 5.4, 6.6, 'H'); // warm terracotta-brown base

  // Bright golden geometric scute plates!
  ellipse(b, cx, cy - 3.0, 2.4, 1.8, 'Y');
  plot(b, cx - 1, cy - 3, 'y');
  ellipse(b, cx, cy + 0.5, 2.6, 2.0, 'Y');
  plot(b, cx - 1, cy, 'y');
  ellipse(b, cx, cy + 4.0, 2.0, 1.5, 'a');
  // Side golden scutes
  ellipse(b, cx - 3.4, cy - 1.5, 1.4, 1.8, 'h');
  ellipse(b, cx + 3.4, cy - 1.5, 1.4, 1.8, 'h');
  ellipse(b, cx - 3.2, cy + 2.5, 1.4, 1.8, 'a');
  ellipse(b, cx + 3.2, cy + 2.5, 1.4, 1.8, 'a');

  // Tiny pointed tail
  plot(b, cx, cy + 10, 's');

  // Soft white-aqua bubbles rising gracefully beside turtle
  const by1 = 22 - ((f * 2.2) % 16);
  if (by1 >= 4) plot(b, cx - 12, by1, 'Q');
  const by2 = 24 - (((f + 4) * 2.2) % 16);
  if (by2 >= 4) plot(b, cx + 12, by2, 'w');

  outline(b, 'k');
  return toRaster(b);
}

// ---------------------------------------------------------------------------
// 6. SIQUIRRES — Locomotora INCOFER (azul, blanco y rojo) Ferrocarril Atlántico
// ---------------------------------------------------------------------------
function makeSiquirres(f) {
  const b = blank();
  const t = (f / FRAMES) * Math.PI * 2;
  const vib = f % 2 === 0 ? 0 : -1;

  // Steel rails & parallax wooden ties passing underneath
  rect(b, 2, 23, 28, 1, 'i');
  rect(b, 2, 24, 28, 1, 'z');
  for (let x = 2; x <= 29; x += 4) {
    const tx = 2 + ((x - f * 1 + 32) % 28);
    rect(b, tx, 25, 2, 1, 'b');
  }

  // Smooth 8-frame rising diesel/steam plume from exhaust stack (x=19)
  for (let p = 0; p < 3; p++) {
    const age = (f + p * 2.6) % FRAMES;
    const px = Math.round(19 - age * 1.45);
    const py = Math.round(10 - age * 0.85);
    const rad = age < 3 ? 1.1 : age < 5.5 ? 1.7 : 1.2;
    const col = age < 3 ? 'w' : age < 5.5 ? 'm' : 'l';
    if (px >= 3 && py >= 3) ellipse(b, px, py, rad, rad * 0.8, col);
  }

  // Real Costa Rican INCOFER blue, white & red locomotive body!
  // Cab rear (left)
  rect(b, 4, 10 + vib, 8, 9, 'B');
  rect(b, 3, 9 + vib, 10, 2, 'w');
  // Cab windows
  rect(b, 5, 12 + vib, 2, 3, 'Q');
  rect(b, 8, 12 + vib, 3, 3, 'Q');
  plot(b, 5, 12 + vib, 'w');
  plot(b, 8, 12 + vib, 'w');

  // Long hood (classic GE diesel-electric U10B / Ferrocarril al Atlántico)
  rect(b, 12, 12 + vib, 13, 7, 'B');
  // Crisp white stripe along mid body
  rect(b, 4, 16 + vib, 21, 1, 'w');
  // Iconic Costa Rican bold red nose & bottom band
  rect(b, 23, 12 + vib, 3, 7, 'r');
  rect(b, 4, 17 + vib, 22, 2, 'r');
  // Hood highlight roof
  line(b, 12, 12 + vib, 24, 12 + vib, 'A');
  // Radiator vent slats
  for (let x = 14; x <= 20; x += 2) {
    line(b, x, 13 + vib, x, 15 + vib, 'D');
  }
  // Exhaust stack
  rect(b, 18, 10 + vib, 2, 2, 'f');

  // Glowing headlamp + soft oscillating beam
  plot(b, 26, 13 + vib, 'w');
  plot(b, 26, 14 + vib, 'y');
  if (f >= 1 && f <= 6) {
    plot(b, 28, 13 + vib, 'y');
    plot(b, 29, 12 + vib, f % 2 === 0 ? 'y' : 'Y');
    plot(b, 29, 14 + vib, 'y');
  }

  // Chassis & bogies
  rect(b, 4, 19 + vib, 22, 2, 'f');
  // 4 steel wheels with smooth rotating spoke glint
  const wheelXs = [7, 11, 19, 23];
  for (const wx of wheelXs) {
    ellipse(b, wx, 21.5, 1.8, 1.8, 'Z');
    const ang = t + wx * 0.4;
    plot(b, wx + Math.cos(ang), 21.5 + Math.sin(ang), 'y');
    plot(b, wx, 21.5, 'i');
  }

  outline(b, 'k');
  return toRaster(b);
}

// ---------------------------------------------------------------------------
// 7. MOÍN — Grúa Pórtico Azul-Blanca de APM Terminals Moín (TCM)
// ---------------------------------------------------------------------------
function makeMoin(f) {
  const b = blank();
  const t = (f / FRAMES) * Math.PI * 2;

  // Harbor water line & gentle wave shimmer on right
  rect(b, 2, 25, 28, 2, 'B');
  for (let x = 3; x <= 28; x++) {
    if ((x + f) % 5 === 0) plot(b, x, 25, 'Q');
  }
  // Concrete pier deck
  rect(b, 2, 23, 28, 2, 'm');
  line(b, 2, 23, 29, 23, 'w');

  // Stacked yard containers (real APM Terminals Moín colors!)
  rect(b, 3, 19, 5, 4, 'Y'); line(b, 3, 19, 7, 19, 'y'); // yellow
  rect(b, 3, 15, 5, 4, 'g'); line(b, 3, 15, 7, 15, 't'); // green
  rect(b, 9, 19, 4, 4, 'r'); line(b, 9, 19, 12, 19, 'p'); // coral

  // Iconic tall APM Terminals SKY-BLUE & WHITE STS gantry crane
  // Left & right portal legs
  rect(b, 8, 8, 2, 15, 'B'); line(b, 8, 8, 8, 22, 'A');
  rect(b, 15, 8, 2, 15, 'B'); line(b, 15, 8, 15, 22, 'A');
  // Cross bracing
  line(b, 9, 10, 15, 16, 'w');
  line(b, 15, 10, 9, 16, 'A');
  rect(b, 8, 17, 9, 1, 'w');

  // Long horizontal white & blue Ship-to-Shore boom
  rect(b, 3, 7, 25, 2, 'w');
  line(b, 3, 8, 27, 8, 'B');
  // Upper apex tower & diagonal steel stays
  line(b, 12, 3, 4, 7, 'A');
  line(b, 12, 3, 26, 7, 'A');
  rect(b, 11, 3, 3, 4, 'B');
  line(b, 12, 3, 12, 6, 'w');

  // Blinking red aviation beacon at apex
  if (f === 0 || f === 1 || f === 4 || f === 5) {
    plot(b, 12, 2, 'r');
    plot(b, 12, 1, 'p');
  } else {
    plot(b, 12, 2, 'w');
  }

  // Smooth sinusoidal trolley + swinging coral shipping container
  const tx = 21 + Math.round(Math.sin(t) * 3.5);
  const drop = 13 + Math.round(Math.cos(t) * 2.0);
  const sway = Math.round(Math.cos(t) * 0.9);

  // Trolley cab
  rect(b, tx - 1, 9, 3, 2, 'f');
  plot(b, tx, 9, 'y');
  // Dual hoist cables
  line(b, tx - 1, 11, tx - 1 + sway, drop - 1, 'i');
  line(b, tx + 1, 11, tx + 1 + sway, drop - 1, 'i');
  // Yellow spreader bar
  rect(b, tx - 2 + sway, drop - 1, 5, 1, 'y');
  // Coral shipping container
  const cx = tx - 2 + sway;
  rect(b, cx, drop, 5, 4, 'r');
  line(b, cx, drop, cx + 4, drop, 'p');
  line(b, cx, drop + 3, cx + 4, drop + 3, 'd');
  plot(b, cx + 1, drop + 1, 'R');
  plot(b, cx + 3, drop + 1, 'R');

  outline(b, 'k');
  return toRaster(b);
}

// ---------------------------------------------------------------------------
// 8. BRIBRI — U'suré (Casa Cónica Sagrada Bribri de Talamanca)
// ---------------------------------------------------------------------------
function makeBribri(f) {
  const b = blank();
  const t = (f / FRAMES) * Math.PI * 2;

  // Quiet starry night sky around sacred peak
  if (f % 4 === 0 || f % 4 === 1) plot(b, 6, 7, 'y');
  else plot(b, 6, 7, 'l');
  if (f % 4 === 2 || f % 4 === 3) plot(b, 25, 6, 'w');
  else plot(b, 25, 6, 'y');
  plot(b, 23, 10, f % 2 === 0 ? 'w' : 'l');

  // Delicate wisps of sacred ceremonial smoke drifting smoothly upward
  for (let s = 0; s < 3; s++) {
    const age = (f + s * 2.6) % FRAMES;
    const sx = 15.5 + Math.sin(age * 0.9 + s) * 1.4;
    const sy = 5.5 - age * 0.55;
    if (sy >= 1 && sy <= 6) plot(b, sx, sy, age < 4 ? 'w' : 'm');
  }

  // Ground earth & lush Talamanca foliage flanking the U'suré
  rect(b, 2, 24, 28, 3, 'G');
  rect(b, 2, 25, 28, 2, 'e');
  ellipse(b, 6, 22, 3.2, 2.8, 'G'); ellipse(b, 5.5, 21, 2.2, 1.8, 'g');
  ellipse(b, 25.5, 22, 3.4, 2.8, 'G'); ellipse(b, 25, 21, 2.2, 1.8, 't');

  // Iconic conical palm-thatched roof of the U'suré (tall cosmic cone!)
  for (let y = 7; y <= 24; y++) {
    const u = (y - 7) / 17;
    const hw = 0.8 + u * 9.5;
    for (let x = Math.round(15.5 - hw); x <= Math.round(15.5 + hw); x++) {
      // Thatch lit from upper-left, shaded warm cedar right
      let col = x < 14 ? 'u' : x < 18 ? 'U' : 'b';
      // Subtle thatched vertical texture
      if ((x + y) % 4 === 0 && x < 15) col = 'Y';
      plot(b, x, y, col);
    }
  }
  // Concentric woven rattan ring bands (real structural rings of the U'suré!)
  for (const ry of [12, 16, 20]) {
    const u = (ry - 7) / 17;
    const hw = Math.round(0.8 + u * 9.5);
    for (let x = 15 - hw; x <= 16 + hw; x++) {
      plot(b, x, ry, 'v');
    }
  }
  // Sacred terracotta clay vessel crowning the apex of the U'suré!
  rect(b, 14, 5, 3, 2, 'H');
  plot(b, 14, 5, 'h');
  plot(b, 15, 4, 'r');

  // Traditional arched wooden doorway with warm flickering hearth glow!
  const glowBright = Math.sin(t) > 0;
  for (let y = 19; y <= 24; y++) {
    const hw = y === 19 ? 1.5 : 2.3;
    for (let x = Math.round(15.5 - hw); x <= Math.round(15.5 + hw); x++) {
      plot(b, x, y, 'k');
    }
  }
  // Warm ceremonial fire glow inside
  rect(b, 14, 21, 3, 3, 'R');
  rect(b, 15, 22, 1, 2, glowBright ? 'w' : 'y');
  plot(b, 14, 23, glowBright ? 'y' : 'Y');
  plot(b, 16, 23, glowBright ? 'y' : 'Y');
  if (glowBright) plot(b, 15, 21, 'Y');

  // Subtle warm threshold light on ground in front of doorway
  line(b, 13, 25, 18, 25, glowBright ? 'Y' : 'a');

  outline(b, 'k');
  return toRaster(b);
}

const MARKS = [
  ['cahuita', makeCahuita],
  ['puerto_viejo', makePuertoViejo],
  ['talamanca', makeTalamanca],
  ['matina', makeMatina],
  ['tortuguero', makeTortuguero],
  ['siquirres', makeSiquirres],
  ['moin', makeMoin],
  ['bribri', makeBribri],
];

// Existing logo & seal lighting pipeline (unchanged).
const MAT = new Map([
  [W.join(), 'chalk'],
  [CREAM.join(), 'canvas'],
  [B3.join(), 'leaf'],
  [SUN.join(), 'sun'],
  [MANGO.join(), 'sun'],
  [CORAL.join(), 'coral'],
  [OCEAN.join(), 'sea'],
  [TIDE.join(), 'deep'],
  [NAVY.join(), 'deep'],
]);
const matOf = (c) => MAT.get(c.join()) || 'chalk';

const LOGO = [
  '............',
  '......**....',
  '..#...**..#.',
  '...#.**.#...',
  '....****....',
  '..********..',
  '.**********.',
  '....****....',
  '...#.**.#...',
  '..#...**..#.',
  '.###..##..##',
  '..#.##..#.#.',
];
function drawLogo(fill, sun, accent) {
  const g = record(matOf);
  LOGO.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '#') g.px(x, y, fill);
    else if (ch === '*') g.px(x, y, sun);
    else if (ch === '+') g.px(x, y, accent);
  }));
  return bakeOps(g.ops, 12, 12);
}

function drawSeal() {
  const g = record(matOf);
  g.hl(2, 15, 0, W); g.hl(2, 15, 17, W); g.vl(0, 2, 15, W); g.vl(17, 2, 15, W);
  g.hl(1, 16, 1, B3); g.hl(1, 16, 16, B3); g.vl(1, 1, 16, B3); g.vl(16, 1, 16, B3);
  g.el(9, 7, 3.4, 3.4, CREAM); g.el(9, 7, 1.8, 1.8, W);
  const rays = [[9, 0, 9, 2], [3, 2, 4, 4], [15, 2, 14, 4], [2, 7, 4, 7], [14, 7, 16, 7]];
  for (const [a, b, c, d] of rays) g.ln(a, b, c, d, CORAL);
  for (let x = 2; x <= 15; x++) {
    const y = 12 + Math.round(Math.sin((x - 2) * 0.95) * 1.2);
    g.px(x, y, W); if (x % 3 !== 0) g.px(x, y + 1, W);
  }
  g.hl(4, 13, 15, B3);
  g.ln(5, 10, 9, 9, SUN); g.ln(9, 9, 13, 10, SUN);
  return bakeOps(g.ops, 18, 18);
}

export async function buildMarks() {
  const preview = new Raster(FRAMES * (SIZE + 3) + 3, MARKS.length * (SIZE + 3) + 3, OCEAN);

  for (let i = 0; i < MARKS.length; i++) {
    const [, makeFrame] = MARKS[i];
    const sheet = new Raster(SIZE * FRAMES, SIZE);
    for (let f = 0; f < FRAMES; f++) {
      const r = makeFrame(f);
      if (f === 0) {
        await savePNG(r, `${OUT}/mark-${String(i + 1).padStart(2, '0')}.png`, SCALE);
      }
      sheet.blit(r, f * SIZE, 0);
      preview.blit(r, 3 + f * (SIZE + 3), 3 + i * (SIZE + 3));
    }
    await savePNG(sheet, `${OUT}/mark-${String(i + 1).padStart(2, '0')}-sheet.png`, SCALE);
  }

  await mkdir('_research/art', { recursive: true });
  await savePNG(preview, '_research/art/marks-anim-preview.png', 3);

  await savePNG(drawLogo(W, SUN, CORAL), `${OUT}/logo-light.png`, 4);
  await savePNG(drawLogo(OCEAN, MANGO, CORAL), `${OUT}/logo-dark.png`, 4);
  await savePNG(drawSeal(), `${OUT}/seal.png`, 5);
  console.log('animated marks (8x8 frames @ 32x32), logos and seal written');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  buildMarks();
}
