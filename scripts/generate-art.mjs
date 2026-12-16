// Casa Limón: original pixel-art generator. Every scene is painted from code.
// Run with: npm run art
import { Raster, P, rgb, rgba, mix, rng, clamp, smooth, lerp, bayer, SKY_RAMP, WATER_RAMP, COOL_GREY_RAMP, hexOrRgb, ditherRamp, pickRamp, waveDashes, savePNG } from './pixel.mjs';

const OUT = 'public/assets/art';
const C = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, rgb(v)]));
const A = (hex, a) => rgba(hex, a);

function rectLine(r, x0, x1, y, c) { r.hline(x0, x1, y, c); }
function silhouetteRect(r, x, y, w, h, c) { r.rect(x, y, w, h, c); }

/* ============================================================
   Shared motifs
   ============================================================ */

// Curved coconut palm, painted as a crisp silhouette.
function palm(r, bx, by, h, lean, dark, light, accent = null) {
  // trunk: quadratic arc, 1–2 px thick
  for (let i = 0; i <= h; i++) {
    const t = i / h;
    const x = Math.round(bx + lean * (1 - Math.pow(1 - t, 2.1)));
    const y = by - i;
    r.set(x, y, i % 5 === 0 ? light : dark);
    if (i < h * 0.35) r.set(x - 1 < bx ? x + 1 : x - 1, y, dark);
  }
  const tx = Math.round(bx + lean), ty = by - h;
  const fronds = [
    [-1, 0.15, h * 0.62, 1.0], [1, 0.15, h * 0.62, 1.0],
    [-1, 0.55, h * 0.48, 0.9], [1, 0.55, h * 0.48, 0.9],
    [-0.7, -0.25, h * 0.4, 0.8], [0.7, -0.25, h * 0.4, 0.8],
  ];
  for (const [dx, arch, len, drop] of fronds) {
    const steps = Math.max(4, Math.round(len));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const fx = Math.round(tx + dx * len * t * 1.15);
      const fy = Math.round(ty + arch * len * 0.35 * t - len * 0.22 * Math.sin(t * Math.PI) + (drop * len * 0.5) * t * t);
      r.set(fx, fy, s > steps * 0.72 ? light : dark);
      if (s % 3 === 1 && s < steps * 0.85) {
        r.set(fx, fy + 1, dark);
        r.set(fx + (dx >= 0 ? 1 : -1), fy + 1, dark);
      }
    }
  }
  // crown knot
  r.rect(tx - 1, ty - 1, 2, 2, light);
  if (accent) { r.set(tx + 1, ty + 2, accent); r.set(tx - 2, ty + 1, accent); }
}

function broadleaf(r, cx, cy, rx, ry, dark, mid, accent = null, seed = 3) {
  const rand = rng(seed);
  r.ellipse(cx, cy, rx, ry, dark);
  for (let i = 0; i < rx * ry * 0.8; i++) {
    const x = Math.round(cx + (rand() * 2 - 1) * rx * 0.8);
    const y = Math.round(cy + (rand() * 2 - 1) * ry * 0.75);
    if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 0.9) r.set(x, y, rand() < 0.58 ? mid : dark);
  }
  if (accent) {
    for (let i = 0; i < 4; i++) {
      const x = Math.round(cx + (rand() * 2 - 1) * rx * 0.65);
      const y = Math.round(cy - ry * 0.4 + (rand() * 2 - 1) * ry * 0.35);
      r.set(x, y, accent);
      if (rand() < 0.5) r.set(x + 1, y, accent);
    }
  }
}

function stiltHouse(r, x, baseY, w, h, opts = {}) {
  const {
    body = C.tide, bodyLight = C.blue6, roof = C.navy, roofEdge = C.blue6, roofHi = C.blue4,
    post = C.navy, window = C.sun, windowAlt = C.mango, accent = C.coral, bays = 2, lit = [0], glow = true, seed = 1,
  } = opts;
  const roofH = Math.round(h * 0.42);
  const bodyTop = baseY - h + roofH;
  // stilts
  const posts = Math.max(3, Math.round(w / 5));
  for (let i = 0; i < posts; i++) {
    const px = x + 1 + Math.round((i / (posts - 1)) * (w - 3));
    r.vline(px, baseY, baseY + 5, post);
    r.set(px, baseY + 5, C.navy);
  }
  // deck beam
  r.rect(x - 2, baseY, w + 4, 2, post);
  r.hline(x - 1, x + w, baseY - 1, roofEdge);
  // walls
  r.rect(x, bodyTop, w, baseY - bodyTop, body);
  r.rect(x, bodyTop, w, 2, bodyLight);
  // weatherboard texture
  for (let yy = bodyTop + 3; yy < baseY - 1; yy += 3) {
    for (let xx = x + (yy % 2); xx < x + w; xx += 4) r.set(xx, yy, bodyLight);
  }
  // roof
  const peakX = x + Math.floor(w / 2);
  r.poly([[x - 3, bodyTop + 1], [peakX, bodyTop - roofH + 1], [x + w + 3, bodyTop + 1], [x + w + 2, bodyTop + 3], [x - 2, bodyTop + 3]], roof);
  for (let s = 0; s < Math.round(roofH * 0.7); s++) {
    const lx = peakX - s * (w / 2 / roofH) * 1.0 - 1;
    const rx = peakX + s * (w / 2 / roofH) * 1.0 + 1;
    const yy = bodyTop - s;
    if (yy > bodyTop - roofH + 2) {
      if (s % 2 === 0) { r.set(Math.round(lx), yy, roofHi); r.set(Math.round(rx), yy, roofEdge); }
    }
  }
  r.hline(x - 4, x + w + 4, bodyTop + 2, roof);
  r.hline(x - 3, x + w + 3, bodyTop + 3, accent);
  // bays (openings) + windows
  const gap = 3, bayW = Math.floor((w - gap * (bays + 1)) / bays);
  const bh = Math.max(5, bodyBaseH(h, roofH) - 6);
  for (let b = 0; b < bays; b++) {
    const bx = x + gap + b * (bayW + gap);
    const by = bodyTop + 5;
    r.rect(bx, by, bayW, bh, mix(body, C.ink, 0.55));
    r.hline(bx, bx + bayW - 1, by, bodyLight);
    // counter
    r.rect(bx, by + bh - 2, bayW, 2, bodyLight);
    if (lit.includes(b)) {
      // window pane
      const wx = bx + Math.floor(bayW / 2) - 1;
      const wy = by + 2;
      r.rect(wx, wy, 3, 3, window);
      r.set(wx, wy, C.cream);
      if (glow) { r.set(wx - 1, wy + 1, windowAlt); }
      r.vline(wx + 1, wy, wy + 2, mix(body, C.ink, 0.5));
    }
  }
  // little ladder / steps
  r.vline(x + w + 1, baseY + 1, baseY + 4, roofEdge);
  r.vline(x + w + 4, baseY + 1, baseY + 4, roofEdge);
  for (let yy = baseY + 2; yy <= baseY + 4; yy++) r.hline(x + w + 1, x + w + 4, yy, roofEdge);
}
function bodyBaseH(h, roofH) { return h - roofH; }

function toggleHouseLamp(r, x, baseY, w, h, on = true) {
  // small warm cluster near the door; used by interactive overlays? kept static.
}

function lighthouse(r, x, baseY, h, opts = {}) {
  const { body = C.paper, band = C.sea, dark = C.navy, light = C.sun, accent = C.coral, lit = true } = opts;
  const bw = 5;
  for (let i = 0; i < h - 5; i++) {
    const t = i / (h - 5);
    const w = Math.round(lerp(5, 3, t));
    const yy = baseY - 1 - i;
    const xx = x - Math.floor(w / 2);
    const stripe = Math.floor(i / 4) % 2 === 1;
    r.hline(xx, xx + w - 1, yy, stripe ? band : body);
    r.set(xx, yy, mix(stripe ? band : body, C.ink, 0.25));
  }
  // gallery
  const gy = baseY - h + 4;
  r.rect(x - 3, gy, 7, 1, dark);
  r.set(x - 3, gy - 1, dark); r.set(x + 3, gy - 1, dark);
  // lantern room
  r.rect(x - 2, gy - 4, 5, 4, dark);
  r.rect(x - 1, gy - 3, 3, 2, lit ? light : C.blue6);
  r.set(x, gy - 2, lit ? C.paper : C.blue4);
  // cap
  r.poly([[x - 2, gy - 4], [x, gy - 6], [x + 2, gy - 4]], accent);
  r.set(x, gy - 7, dark);
  // door
  r.rect(x - 1, baseY - 4, 2, 3, dark);
  if (lit) {
    // tiny glow halo
    r.set(x + 4, gy - 2, C.sun); r.set(x - 4, gy - 2, C.sun);
    r.set(x + 2, gy - 6, C.cream); r.set(x - 2, gy - 6, C.cream);
  }
}

function crane(r, x, baseY, h, color = C.navy, edge = C.blue6, accent = C.coral) {
  // legs
  r.vline(x, baseY - h + 6, baseY, color);
  r.vline(x + 12, baseY - h + 6, baseY, color);
  r.vline(x + 1, baseY - h + 6, baseY, color);
  r.vline(x + 11, baseY - h + 6, baseY, color);
  // cross braces
  for (let y = baseY - h + 10; y < baseY; y += 7) {
    r.hline(x, x + 12, y, color);
    r.line(x + 1, y, x + 11, Math.min(y + 5, baseY), edge === color ? color : color);
  }
  // top boom
  const by = baseY - h;
  r.rect(x - 10, by, 40, 2, color);
  r.hline(x - 10, x + 29, by, edge);
  r.line(x, by, x + 12, by - 7, color);
  r.line(x + 12, by - 7, x + 27, by, color);
  // cab
  r.rect(x + 5, by + 2, 7, 5, color);
  r.rect(x + 6, by + 3, 4, 2, C.sun);
  // cable + load
  r.vline(x + 25, by + 2, by + 12, color);
  r.rect(x + 22, by + 12, 7, 4, accent);
  r.hline(x + 22, x + 28, by + 12, C.cream);
  // counterweight
  r.rect(x - 10, by + 2, 5, 4, color);
  r.set(x - 8, by + 2, edge);
}

function containerStack(r, x, y, cols = 3, rows = 2, palette = [C.coral, C.blue6, C.blue4, C.mango, C.tide]) {
  for (let rr = 0; rr < rows; rr++) {
    for (let cc = 0; cc < cols - (rr % 2); cc++) {
      const c = palette[(cc + rr * 2) % palette.length];
      const xx = x + cc * 9 + (rr % 2) * 4;
      const yy = y - rr * 4;
      r.rect(xx, yy, 8, 3, c);
      r.hline(xx, xx + 7, yy, mix(c, C.paper, 0.28));
      r.hline(xx, xx + 7, yy + 2, mix(c, C.ink, 0.35));
      for (let k = 1; k < 8; k += 2) r.set(xx + k, yy + 1, mix(c, C.ink, 0.2));
    }
  }
}

function bodegaCargo(r, x, y, w, h, opts = {}) { // low stilt warehouse for feature art
  stiltHouse(r, x, y, w, h, opts);
}

// Sailboat at waterline. waterY is the row where hull sits.
function sailboat(r, x, waterY, s = 1, opts = {}) {
  const { hull = C.navy, hullEdge = C.blue6, sail = C.cream, sailShade = C.blue3, accent = C.coral, kind = 'sloop', reflection = true } = opts;
  const len = Math.round(18 * s);
  // hull: shallow crescent
  for (let i = 0; i < len; i++) {
    const t = i / (len - 1);
    const depth = Math.round(1 + 2.6 * s * Math.sin(Math.PI * t));
    for (let d = 0; d < depth; d++) r.set(x + i, waterY + d, d === 0 ? hullEdge : hull);
  }
  r.set(x - 1, waterY - 1, hull); r.set(x, waterY - 1, hull); r.set(x + len - 1, waterY - 1, hull);
  const mastH = Math.round((kind === 'sloop' ? 21 : 16) * s);
  const mx = x + Math.round(len * 0.52);
  r.vline(mx, waterY - mastH, waterY - 1, hull);
  // main sail (right) + jib (left)
  const mainW = Math.round((kind === 'sloop' ? 11 : 8) * s);
  for (let yy = 0; yy < mastH - 2; yy++) {
    const topY = waterY - mastH + 2 + yy;
    const wgt = Math.round(mainW * (yy / (mastH - 2)) ** 0.9);
    for (let k = 1; k <= wgt; k++) {
      const shade = k > wgt - 2 ? sailShade : sail;
      r.set(mx + k, topY, k === wgt && yy % 4 === 0 ? sailShade : shade);
    }
  }
  const jibW = Math.round(mainW * 0.55);
  for (let yy = 0; yy < Math.round((mastH - 4) * 0.72); yy++) {
    const topY = waterY - Math.round((mastH - 4) * 0.72) + yy + 2;
    const wgt = Math.round(jibW * ((yy + 1) / (Math.round((mastH - 4) * 0.72) + 1)) ** 1.1);
    for (let k = 1; k <= wgt; k++) r.set(mx - k, topY, k === wgt ? sailShade : sail);
  }
  // pennant
  const py = waterY - mastH;
  r.set(mx, py, hull); r.set(mx + 1, py, accent); r.set(mx + 2, py, accent); r.set(mx + 2, py + 1, accent);
  if (reflection) {
    reflectStrip(r, x - 1, waterY + 4, len + 2, Math.round(7 * s) + 2, [C.blue5, C.blue6, C.navy], Math.round(len * 0.8), {
      sailCols: [C.blue4, C.blue3], seed: Math.round(x * 13 + waterY),
    });
  }
}

// Launch / panga (small motor boat with canopy).
function launch(r, x, waterY, s = 1, opts = {}) {
  const { hull = C.navy, hullHi = C.blue6, canopy = C.cream, canopyShade = C.blue3, accent = C.coral, post = C.navy, reflection = true, motor = true } = opts;
  const len = Math.round(15 * s);
  for (let i = 0; i < len; i++) {
    const t = i / (len - 1);
    const depth = Math.round((1 + 1.6 * Math.sin(Math.PI * t)) * Math.max(0.8, s));
    for (let d = 0; d < depth; d++) r.set(x + i, waterY + d, d === 0 ? hullHi : hull);
  }
  r.set(x - 1, waterY - 1, hull); r.set(x + len - 1, waterY - 1, hull);
  if (motor) {
    r.vline(x - 1, waterY - 2, waterY + 1, hull);
    r.set(x - 2, waterY - 2, hull);
  }
  const cw = Math.round(8 * s), cx = x + Math.round(len * 0.38);
  if (s >= 0.75) {
    // canopy posts
    r.vline(cx + 1, waterY - Math.round(6 * s), waterY - 1, post);
    r.vline(cx + cw, waterY - Math.round(5 * s), waterY - 1, post);
    // canopy roof
    const cy = waterY - Math.round(6 * s);
    r.rect(cx, cy, cw + 3, Math.max(1, Math.round(2 * s)), canopy);
    r.hline(cx, cx + cw + 2, cy + Math.max(1, Math.round(2 * s)) - 1, canopyShade);
    r.set(cx + cw + 2, cy, accent);
    // cargo / people silhouettes
    r.rect(cx + 2, waterY - 2, 2, 2, C.ink);
    r.rect(cx + 5, waterY - 2, 2, 2, C.ink);
  }
  if (reflection) reflectStrip(r, x - 1, waterY + 3, len + 2, Math.round(5 * s) + 1, [C.blue5, C.blue6, C.navy], Math.round(len * 0.72), { seed: Math.round(x * 7 + 3) });
}

// Broken horizontal reflection strips beneath an object.
function reflectStrip(r, x, y, w, h, colors, maxW = w, opts = {}) {
  const { seed = 1, sailCols = null } = opts;
  const rand = rng(seed);
  for (let row = 0; row < h; row++) {
    const shrink = row / Math.max(1, h - 1);
    const width = Math.max(2, Math.round(maxW * (1 - shrink * 0.55) * lerp(0.95, 0.55, rand() * 0.5)));
    const cx = x + Math.round((w - width) / 2 + (rand() * 2 - 1) * 2.2);
    const c = colors[Math.floor(rand() * colors.length)];
    let px = cx;
    while (px < cx + width) {
      const seg = Math.max(1, Math.round(rand() * 5 + 1));
      const gap = rand() < 0.5 ? 1 : 0;
      for (let k = 0; k < seg && px + k < cx + width; k++) r.set(px + k, y + row, c);
      px += seg + gap;
    }
    if (sailCols && row < Math.ceil(h * 0.65)) {
      const c2 = sailCols[Math.floor(rand() * sailCols.length)];
      const sx = x + Math.round(w * 0.45 + (rand() * 2 - 1) * 2);
      for (let k = 0; k < Math.round(w * 0.35 * (1 - shrink * 0.4)); k++) if (rand() < 0.72) r.set(sx + k, y + row, c2);
    }
  }
}

function cloudBand(r, x0, x1, y, thick, cols, seed = 1, gapChance = 0.1) {
  const rand = rng(seed + x0 * 3 + y * 7);
  const len = x1 - x0;
  for (let t = 0; t < thick; t++) {
    const inset = t === 0 || t === thick - 1 ? Math.round(len * 0.12) : 0;
    for (let x = x0 + inset; x <= x1 - inset; x++) {
      const edge = x < x0 + inset + 3 || x > x1 - inset - 3;
      if (rand() < gapChance) continue;
      const col = edge || (t === 0 && rand() < 0.5) ? cols[0] : cols[Math.min(cols.length - 1, 1 + Math.floor(rand() * (cols.length - 1)))];
      r.set(x, y + t, col);
    }
  }
}

function fadeToWhite(r, yStart, opts = {}) {
  const { seed = 2, strength = 1.05, amp = 0.09 } = opts;
  const rand = rng(seed);
  const H = r.h, W = r.w;
  for (let y = yStart; y < H; y++) {
    const t = (y - yStart) / Math.max(1, H - 1 - yStart);
    for (let x = 0; x < W; x++) {
      const wave = amp * Math.sin(x * 0.11 + seed) + amp * 0.5 * Math.sin(x * 0.37 + y * 0.25 + seed);
      const th = Math.pow(t, 1.35) * strength + wave + (rand() - 0.5) * 0.1;
      const b = bayer(x, y);
      if (b < th) r.set(x, y, C.paper);
    }
  }
  // guarantee a clean bottom edge
  for (let x = 0; x < W; x++) {
    for (let y = H - 2; y < H; y++) r.set(x, y, C.paper);
  }
}

function fadeToTransparent(r, yStart, opts = {}) {
  const { seed = 2, strength = 1.05, amp = 0.09 } = opts;
  const rand = rng(seed);
  const H = r.h, W = r.w;
  const clear = [0, 0, 0, 0];
  for (let y = yStart; y < H; y++) {
    const t = (y - yStart) / Math.max(1, H - 1 - yStart);
    for (let x = 0; x < W; x++) {
      const wave = amp * Math.sin(x * 0.11 + seed) + amp * 0.5 * Math.sin(x * 0.37 + y * 0.25 + seed);
      const th = Math.pow(t, 1.35) * strength + wave + (rand() - 0.5) * 0.1;
      const b = bayer(x, y);
      if (b < th) r.set(x, y, clear);
    }
  }
  // guarantee a clean bottom edge
  for (let x = 0; x < W; x++) {
    for (let y = H - 2; y < H; y++) r.set(x, y, clear);
  }
}

/* ============================================================
   HERO: Bahía de Limón al atardecer
   ============================================================ */

function paintHero(W, H, cfg) {
  const r = new Raster(W, H);
  const { horizon, moon, moonR, glowSigma, copySafeBottom, seed, fadeStart, boathouse, leftPort, rightHills, boats } = cfg;

  // ---- sky
  const skyBase = (x, y) => {
    const v = 0.16 + 0.33 * Math.pow(smooth((y + 12) / (horizon + 28)), 1.25);
    const dx = (x - moon.x) / glowSigma.x, dy = (y - moon.y) / glowSigma.y;
    const glow = 0.5 * Math.exp(-(dx * dx + dy * dy) * 0.85);
    const smear = 0.08 * Math.exp(-Math.pow((y - moon.y) / (glowSigma.y * 0.55), 2)) * clamp(1 - Math.abs(x - moon.x) / (glowSigma.x * 2.4), 0, 1);
    return clamp(v + glow + smear, 0, 1);
  };
  for (let y = 0; y < horizon + 2; y++) for (let x = 0; x < W; x++) r.set(x, y, pickRamp(SKY_RAMP, skyBase(x, y), x, y, 0.85));

  // ---- stars: sparse, quiet, top half
  {
    const rand = rng(seed + 11);
    for (let i = 0; i < Math.round(W * 0.28); i++) {
      const x = Math.floor(rand() * W), y = Math.floor(rand() * horizon * 0.66);
      if (x < W * 0.58 && y < copySafeBottom) continue;
      const tone = rand();
      r.set(x, y, tone > 0.72 ? C.cream : tone > 0.4 ? C.blue3 : C.blue4);
      if (tone > 0.9) r.set(x + 1, y, C.cream);
    }
  }

  // ---- cloud bands (lighter, clustered toward the moon)
  const cx = moon.x;
  const bands = [
    [cx - 54, cx - 27, horizon * 0.29, 1, 0], [cx + 2, cx + 23, horizon * 0.31, 1, 0],
    [cx - 41, cx - 11, horizon * 0.35, 1, 0], [cx + 20, cx + 42, horizon * 0.37, 1, 0],
    [cx - 63, cx - 30, horizon * 0.41, 2, 0], [cx - 3, cx + 24, horizon * 0.42, 1, 1],
    [cx + 22, cx + 52, horizon * 0.45, 2, 0], [cx - 48, cx - 13, horizon * 0.49, 1, 1],
    [cx - 8, cx + 27, horizon * 0.52, 2, 0], [cx + 31, cx + 61, horizon * 0.55, 1, 0],
    [cx - 67, cx - 25, horizon * 0.59, 2, 0], [cx - 17, cx + 18, horizon * 0.62, 2, 0],
    [cx + 23, cx + 57, horizon * 0.64, 2, 1], [cx - 77, cx - 40, horizon * 0.68, 1, 1],
    [cx - 38, cx - 2, horizon * 0.72, 2, 0], [cx + 12, cx + 48, horizon * 0.74, 2, 0],
    [cx - 89, cx - 52, horizon * 0.77, 1, 0], [cx - 24, cx + 6, horizon * 0.81, 1, 1],
    [cx + 13, cx + 38, horizon * 0.83, 1, 0],
  ];
  for (let i = 0; i < bands.length; i++) {
    const [x0, x1, y, th, tone] = bands[i];
    const yy = Math.round(y);
    const cols = tone === 0
      ? [C.blue5, C.blue4, C.blue3, C.blue2, C.cream]
      : [C.blue5, C.blue6, C.blue4, C.blue3];
    cloudBand(r, Math.round(clamp(x0, 0, W - 2)), Math.round(clamp(x1, 0, W - 2)), yy, th, cols, seed + i * 5, 0.12);
  }
  // a few faint streaks on the far left, just above the horizon
  cloudBand(r, Math.round(W * 0.02), Math.round(W * 0.16), horizon - 13, 1, [C.blue4, C.blue5, C.blue5], seed + 99, 0.18);
  cloudBand(r, Math.round(W * 0.09), Math.round(W * 0.27), horizon - 8, 2, [C.blue4, C.blue3, C.blue5], seed + 98, 0.15);

  // ---- moon: dithered halo + disc
  {
    const { x: mx, y: my } = moon;
    for (let y = Math.round(my - moonR * 2.2); y <= Math.round(my + moonR * 1.1); y++) {
      for (let x = Math.round(mx - moonR * 2.2); x <= Math.round(mx + moonR * 2.2); x++) {
        const d = Math.hypot(x - mx, y - my);
        if (d < moonR + 1 && y <= horizon + 1) {
          r.set(x, y, d < moonR - 1.5 && x < mx + moonR * 0.25 && y < my + 1 ? C.paper : C.cream);
        } else if (d < moonR * 1.9 && y < horizon) {
          const b = bayer(x, y);
          if (b < 0.6 - (d - moonR) / (moonR * 2.4)) r.set(x, y, d < moonR * 1.4 ? C.cream : C.blue2);
        }
      }
    }
    // classic pixel "bite" marks that make the disc read as a warm moon
    r.set(Math.round(mx - 2), Math.round(my + 1), C.sun);
    r.set(Math.round(mx - 1), Math.round(my + 2), C.sun);
    r.set(Math.round(mx + 2), Math.round(my - 2), C.paper);
  }

  // ---- water
  const waterTop = horizon;
  const waterBase = (x, y) => {
    const d = (y - waterTop) / Math.max(1, H - waterTop);
    let t = 0.4 + 0.12 * smooth(d * 1.5);
    t += 0.16 * Math.exp(-(y - waterTop) / 5);
    const dx = Math.abs(x - moon.x);
    const refl = Math.exp(-((dx / (moonR * 1.25)) ** 2)) * Math.exp(-((y - waterTop) / (H - waterTop)) * 1.35);
    t += 0.34 * refl;
    return clamp(t, 0, 1);
  };
  for (let y = waterTop; y < H; y++) for (let x = 0; x < W; x++) r.set(x, y, pickRamp(WATER_RAMP, waterBase(x, y), x, y, 0.85));

  // horizon glow line
  for (let x = 0; x < W; x++) {
    const near = Math.exp(-(((x - moon.x) / (moonR * 2.4)) ** 2));
    if (bayer(x, 2) < 0.5 + near * 0.4) r.set(x, waterTop, near > 0.4 ? C.cream : C.blue3);
  }

  // ---- distant cays
  {
    const isl = [
      [Math.round(W * 0.51), 20, 3], [Math.round(W * 0.55), 10, 2], [Math.round(W * 0.43), 8, 2],
    ];
    for (const [ix, iw, ih] of isl) {
      const baseY = waterTop + 1;
      r.ellipse(ix, baseY, iw / 2, ih * 0.75, C.tide);
      for (let k = 0; k < iw * 0.7; k++) r.set(ix - Math.round(iw * 0.35) + k, baseY - ih, C.navy);
      r.hline(ix - Math.round(iw / 2), ix + Math.round(iw / 2), baseY + 1, C.blue6);
    }
  }

  // ---- distant hills (Talamanca) behind right headland
  {
    const hx = rightHills.x, baseY = waterTop + 1;
    const pts = [
      [hx, baseY], [hx + W * 0.04, baseY - H * 0.025], [hx + W * 0.09, baseY - H * 0.04],
      [hx + W * 0.13, baseY - H * 0.06], [hx + W * 0.17, baseY - H * 0.045], [hx + W * 0.22, baseY - H * 0.075],
      [hx + W * 0.28, baseY - H * 0.05], [W, baseY - H * 0.09], [W, baseY],
    ];
    // far ridge, atmospheric
    for (let x = hx; x < W; x++) {
      const t = (x - hx) / (W - hx);
      const ridge = baseY - H * (0.03 + 0.055 * smooth(t * 1.35) + 0.018 * Math.sin(t * 17) + 0.012 * Math.sin(t * 31));
      for (let y = Math.round(ridge); y < baseY; y++) {
        const f = (y - ridge) / Math.max(1, baseY - ridge);
        r.set(x, y, pickRamp([C.blue4, C.blue3, C.blue4, C.blue5], 0.08 + f * 0.72 + 0.18 * t, x, y, 0.9));
      }
      r.set(x, Math.round(ridge), C.blue2);
    }
    // mid ridge
    for (let x = Math.round(hx + (W - hx) * 0.22); x < W; x++) {
      const t = (x - hx) / (W - hx);
      const ridge = baseY - H * (0.012 + 0.035 * Math.pow(smooth((t - 0.22) / 0.7), 1.2) + 0.009 * Math.sin(t * 42));
      for (let y = Math.round(ridge); y < baseY; y++) {
        const f = (y - ridge) / Math.max(1, baseY - ridge);
        r.set(x, y, pickRamp([C.blue6, C.blue5, C.tide, C.blue6], f * 0.85 + 0.05 * Math.sin(x * 0.7), x, y, 0.9));
      }
    }
  }

  // ---- water reflections of sky light before land is drawn
  for (let y = waterTop + 2; y < fadeStart + 2; y++) {
    const row = y - waterTop;
    const cw = Math.round(moonR * (1.4 + row * 0.13) + 2 * Math.sin(row * 1.7 + seed));
    const jitter = Math.round(1.6 * Math.sin(row * 2.3 + seed * 2));
    for (let k = -cw; k <= cw; k++) {
      const x = Math.round(moon.x) + jitter + k;
      const prob = 0.42 + 0.34 * Math.cos((k / Math.max(1, cw)) * Math.PI * 0.5) - row * 0.004;
      if (bayer(x, y) < prob) {
        const tone = bayer(x + 2, y + 1);
        r.set(x, y, tone > 0.55 ? C.cream : tone > 0.25 ? C.blue2 : C.blue3);
      }
    }
  }

  // ---- LEFT: Limón port headland
  if (leftPort) {
    const { xEnd, baseY } = leftPort;
    // land mass
    const landTop = (x) => {
      const t = x / xEnd;
      return baseY - 4 - 3.2 * Math.sin(t * Math.PI * 0.9) - Math.round(2 * (1 - t));
    };
    for (let x = 0; x <= xEnd; x++) {
      const ty = Math.round(landTop(x));
      for (let y = ty; y <= baseY + 1; y++) {
        const edge = y === ty;
        r.set(x, y, edge ? C.blue6 : y > baseY - 2 ? C.navy : C.tide);
      }
    }
    // land reflection
    for (let x = 0; x <= xEnd; x++) {
      for (let y = baseY + 2; y < baseY + 9; y++) {
        if (rng(x * 7 + y * 13)() < 0.75 - (y - baseY) * 0.07) r.set(x, y, y % 2 ? C.tide : C.navy);
      }
    }

    // trees & palms behind buildings
    const s = W / 240; // scale relative to desktop reference
    palm(r, Math.round(3 * s), baseY - 5, Math.round(13 * s), -2, C.navy, C.blue6, C.coral);
    palm(r, Math.round(8 * s), baseY - 5, Math.round(15 * s), 2, C.navy, C.blue6);
    broadleaf(r, Math.round(15 * s), baseY - 9, Math.round(6 * s), Math.round(3 * s), C.navy, C.tide, C.coral, 5);
    broadleaf(r, Math.round(33 * s), baseY - 7, Math.round(5 * s), Math.round(2.6 * s), C.navy, C.tide, null, 7);

    // city blocks: low-rise silhouettes with lit windows
    const buildings = [
      [18, 8, 4], [23, 6, 5], [30, 5, 7], [36, 6, 5], [43, 4, 9], [48, 5, 6], [54, 3, 4],
    ];
    for (const [bx0, bw, bh] of buildings) {
      const bx = Math.round(bx0 * s), w = Math.max(3, Math.round(bw * s)), h = Math.round(bh * s);
      const by = baseY - 3;
      r.rect(bx, by - h, w, h + 2, C.navy);
      r.hline(bx, bx + w - 1, by - h, C.blue6);
      if (bw >= 5) { // roof detail
        r.rect(bx + 1, by - h - 1, w - 2, 1, C.tide);
        r.set(bx + w - 1, by - h - 2, C.blue6);
      }
      // windows
      for (let wy = by - h + 2; wy < by - 1; wy += 3) {
        for (let wx = bx + 1; wx < bx + w - 1; wx += 2) {
          if ((wx * 3 + wy * 5 + bx) % 7 < 2) r.set(wx, wy, (wx + wy) % 2 ? C.sun : C.mango);
          else r.set(wx, wy, C.tide);
        }
      }
    }
    // church tower (spire)
    {
      const tx = Math.round(43 * s) + 1, ty = baseY - 3;
      r.rect(tx - 1, ty - Math.round(14 * s), 4, Math.round(14 * s), C.navy);
      r.hline(tx - 1, tx + 2, ty - Math.round(14 * s), C.blue6);
      r.poly([[tx - 2, ty - Math.round(14 * s)], [tx + 1, ty - Math.round(20 * s)], [tx + 4, ty - Math.round(14 * s)]], C.navy);
      r.set(tx + 1, ty - Math.round(20 * s) - 1, C.coral);
      r.rect(tx, ty - Math.round(11 * s), 2, 3, C.sun);
      r.rect(tx, ty - Math.round(6 * s), 2, 2, C.mango);
    }

    // cranes
    crane(r, Math.round(9 * s), baseY - 2, Math.round(23 * s), C.navy, C.blue6, C.coral);
    crane(r, Math.round(26 * s), baseY - 1, Math.round(16 * s), C.navy, C.blue6, C.mango);

    // container stacks on quay
    containerStack(r, Math.round(23 * s), baseY - 2, 2, 2, [C.coral, C.blue6, C.blue4, C.mango]);
    containerStack(r, Math.round(48 * s), baseY - 1, 1, 2, [C.blue6, C.blue4, C.coral]);

    // quay edge
    r.rect(0, baseY - 1, xEnd, 2, C.navy);
    r.hline(0, xEnd - 1, baseY - 2, C.blue6);

    // lighthouse at the root of the dock
    lighthouse(r, Math.round(60 * s), baseY, Math.round(21 * s), { lit: true });
    // reflection of lighthouse
    for (let yy = baseY + 2; yy < baseY + 13; yy++) {
      const w = Math.max(1, 4 - Math.floor((yy - baseY) / 4));
      for (let k = -w; k <= w; k++) {
        if ((yy + k * 3 + 40) % 3 !== 0) r.set(Math.round(60 * s) + k, yy, (k + yy) % 4 === 0 ? C.blue4 : C.blue6);
      }
    }
  }

  // ---- stilts houses / bodega along the shore
  if (boathouse) {
    const { x, baseY, w, h, small } = boathouse;
    stiltHouse(r, x, baseY, w, h, {
      body: C.tide, bodyLight: C.blue6, roof: C.navy, roofEdge: C.blue5, roofHi: C.blue3,
      post: C.navy, window: C.sun, windowAlt: C.mango, accent: C.coral, bays: 2, lit: [0, 1], seed: 4,
    });
    // reflection of house + lamplight
    reflectStrip(r, x - 2, baseY + 7, w + 4, Math.max(8, Math.round(h * 0.55)), [C.navy, C.tide, C.tide, C.blue6], w - 2, { seed: x * 5 });
    for (let k = 0; k < 9; k++) {
      if (bayer(x + 9 + k, baseY + 10 + (k % 4)) < 0.6) r.set(x + 9 + Math.round(k * 0.8), baseY + 9 + Math.floor(k / 2), C.sun);
    }
    if (small) {
      const sx = x + w + 9, sy = baseY + 1, sw = small.w, sh = small.h;
      stiltHouse(r, sx, sy, sw, sh, {
        body: C.tide, bodyLight: C.blue6, roof: C.tide, roofEdge: C.blue6, roofHi: C.blue4,
        post: C.navy, window: C.sun, windowAlt: C.mango, accent: C.mango, bays: 1, lit: [0], seed: 9,
      });
      reflectStrip(r, sx - 1, sy + 7, sw + 2, 6, [C.navy, C.tide, C.blue6], sw - 2, { seed: sx * 3 });
    }
    // wooden walkway from shore to the stilt house
    for (let px = leftPort.xEnd - 1; px <= x + 3; px++) {
      r.set(px, baseY - 1, C.navy);
      r.set(px, baseY - 2, C.blue6);
    }
    for (let px = leftPort.xEnd + 1; px < x + 2; px += 5) r.vline(px, baseY - 1, baseY + 4, C.navy);
  }

  // ---- RIGHT: headland with palms and a tiny jetty
  if (rightHills) {
    const { x, baseY } = rightHills;
    // near headland
    for (let xx = x; xx < W; xx++) {
      const t = (xx - x) / (W - x);
      const top = Math.round(baseY - 3 - 8 * smooth(t) - 2.5 * Math.sin(t * 13) - 2 * Math.sin(t * 29 + 1));
      for (let yy = top; yy <= baseY + 1; yy++) {
        const edge = yy === top;
        const c = pickRamp([C.tide, C.navy, C.tide, C.tide], clamp((yy - top) / Math.max(1, baseY - top) + 0.1 * Math.sin(xx * 5), 0, 1), xx, yy, 0.7);
        r.set(xx, yy, edge ? C.blue6 : c);
      }
    }
    // rock face highlights near water
    for (let xx = x + 3; xx < W; xx += 9) {
      const top = Math.round(baseY - 1 - 3 * Math.sin(xx * 0.2));
      for (let k = 0; k < 4; k++) r.set(xx + k, top + (k % 2), C.blue6);
    }
    // foliage on ridge
    broadleaf(r, Math.round(x + (W - x) * 0.2), baseY - 8, 6, 4, C.navy, C.tide, C.coral, 21);
    broadleaf(r, Math.round(x + (W - x) * 0.55), baseY - 10, 7, 4, C.navy, C.tide, C.mango, 22);
    broadleaf(r, Math.round(x + (W - x) * 0.86), baseY - 11, 6, 5, C.navy, C.tide, C.coral, 23);
    palm(r, Math.round(x + (W - x) * 0.34), baseY - 7, 16, -3, C.navy, C.blue6, C.coral);
    palm(r, Math.round(x + (W - x) * 0.72), baseY - 8, 20, 3, C.navy, C.blue6);
    // small jetty + moored launch
    const jx = Math.round(x + (W - x) * 0.1);
    for (let px = jx; px < jx + 15; px++) { r.set(px, baseY + 2, C.navy); r.set(px, baseY + 1, C.blue6); }
    for (let px = jx + 2; px < jx + 15; px += 5) r.vline(px, baseY + 2, baseY + 6, C.navy);
    r.set(jx + 13, baseY - 1, C.sun); r.set(jx + 13, baseY - 2, C.navy);
    // reflection of headland
    reflectStrip(r, x - 2, baseY + 3, W - x + 2, 9, [C.tide, C.navy, C.blue6], W - x - 2, { seed: 77 });
  }

  // ---- boats (background, painted)
  for (const b of boats) {
    if (b.kind === 'sail') sailboat(r, b.x, b.y, b.s, { ...b.opts, reflection: true });
    else if (b.kind === 'launch') launch(r, b.x, b.y, b.s, { ...b.opts, reflection: true });
  }

  // ---- foreground waves
  {
    const w = W, wh = H - waterTop - 6;
    waveDashes(r, 0, waterTop + 2, w, Math.round(wh * 0.55), [C.blue5, C.blue6, C.blue4], { seed: seed + 1, density: 0.024, minLen: 2, maxLen: 7 });
    waveDashes(r, 0, waterTop + Math.round(wh * 0.25), w, Math.round(wh * 0.7), [C.blue4, C.blue5, C.blue3, C.blue6], { seed: seed + 2, density: 0.03, minLen: 2, maxLen: 9 });
    waveDashes(r, 0, waterTop + Math.round(wh * 0.5), w, Math.round(wh * 0.55), [C.blue5, C.blue6, C.navy, C.blue4], { seed: seed + 3, density: 0.02, minLen: 3, maxLen: 10 });
  }

  // ---- pixel fade to transparent at the bottom
  fadeToTransparent(r, fadeStart, { seed: seed + 5, strength: 1.12, amp: 0.1 });
  return r;
}

/* ---------- Hero variant definitions ---------- */

async function buildHeroDesktop() {
  const W = 240, H = 142, s = 1;
  const r = paintHero(W, H, {
    horizon: 98, moon: { x: 183, y: 87 }, moonR: 7, glowSigma: { x: 38, y: 27 },
    copySafeBottom: 97, seed: 41, fadeStart: 129,
    leftPort: { xEnd: 60, baseY: 102 },
    boathouse: { x: 70, baseY: 104, w: 18, h: 15, small: { w: 9, h: 10 } },
    rightHills: { x: 205, baseY: 100 },
    boats: [
      { kind: 'sail', x: 108, y: 119, s: 1.25, opts: { kind: 'sloop' } },
      { kind: 'sail', x: 28, y: 126, s: 0.82, opts: { kind: 'sloop' } },
      { kind: 'sail', x: 212, y: 122, s: 0.9, opts: { kind: 'sloop' } },
      { kind: 'sail', x: 146, y: 109, s: 0.55, opts: { kind: 'sloop' } },
      { kind: 'launch', x: 134, y: 117, s: 0.75, opts: {} },
      { kind: 'sail', x: 83, y: 124, s: 0.62, opts: { kind: 'sloop' } },
      { kind: 'launch', x: 44, y: 128, s: 0.9, opts: { canopy: C.blue3 } },
    ],
  });
  await savePNG(r, `${OUT}/hero-desktop.png`, 6);
}

async function buildHeroTablet() {
  const W = 128, H = 137;
  const r = paintHero(W, H, {
    horizon: 84, moon: { x: 96, y: 76 }, moonR: 5, glowSigma: { x: 25, y: 20 },
    copySafeBottom: 84, seed: 43, fadeStart: 118,
    leftPort: { xEnd: 33, baseY: 88 },
    boathouse: { x: 39, baseY: 89, w: 11, h: 10, small: { w: 6, h: 7 } },
    rightHills: { x: 105, baseY: 87 },
    boats: [
      { kind: 'sail', x: 65, y: 103, s: 0.86, opts: { kind: 'sloop' } },
      { kind: 'sail', x: 26, y: 109, s: 0.62, opts: { kind: 'sloop' } },
      { kind: 'sail', x: 110, y: 106, s: 0.68, opts: { kind: 'sloop' } },
      { kind: 'launch', x: 82, y: 104, s: 0.52, opts: {} },
      { kind: 'launch', x: 46, y: 113, s: 0.62, opts: { canopy: C.blue3 } },
      { kind: 'sail', x: 99, y: 97, s: 0.42, opts: { kind: 'sloop' } },
    ],
  });
  await savePNG(r, `${OUT}/hero-tablet.png`, 6);
}

async function buildHeroMobile() {
  const W = 78, H = 162;
  // Mobile uses a taller sky so copy remains legible before the scene opens up.
  const r = new Raster(W, H);
  const horizon = 128, moon = { x: 58, y: 115 }, moonR = 5, fadeStart = 151, seed = 47;
  for (let y = 0; y < horizon + 2; y++) for (let x = 0; x < W; x++) {
    const v = 0.16 + 0.32 * Math.pow(smooth((y + 14) / (horizon + 30)), 1.3);
    const dx = (x - moon.x) / 23, dy = (y - moon.y) / 16;
    const glow = 0.5 * Math.exp(-(dx * dx + dy * dy) * 0.85);
    const smear = 0.08 * Math.exp(-Math.pow((y - moon.y) / 9, 2)) * clamp(1 - Math.abs(x - moon.x) / 56, 0, 1);
    r.set(x, y, pickRamp(SKY_RAMP, clamp(v + glow + smear, 0, 1), x, y, 0.85));
  }
  // a few quiet stars near the top right
  const rand = rng(seed);
  for (let i = 0; i < 12; i++) {
    const x = 48 + Math.floor(rand() * 28), y = 8 + Math.floor(rand() * 70);
    r.set(x, y, rand() > 0.5 ? C.cream : C.blue3);
  }
  // clouds around the glow, below the copy zone
  const bands = [[27, 50, 99, 1, 0], [37, 58, 75, 1, 1], [43, 42, 72, 2, 0], [51, 55, 76, 1, 0], [56, 28, 58, 2, 0], [62, 44, 72, 2, 1], [68, 12, 44, 1, 1], [72, 34, 62, 2, 0], [78, 4, 34, 2, 0], [83, 42, 70, 1, 1], [87, 14, 50, 2, 0]];
  for (let i = 0; i < bands.length; i++) {
    const [y, x0, x1, th, tone] = bands[i];
    const cols = tone === 0 ? [C.blue5, C.blue4, C.blue3, C.blue2, C.cream] : [C.blue5, C.blue6, C.blue4, C.blue3];
    cloudBand(r, x0, x1, y, th, cols, seed + i * 3, 0.12);
  }
  // moon
  for (let y = moon.y - 8; y <= moon.y + 6; y++) for (let x = moon.x - 9; x <= moon.x + 9; x++) {
    const d = Math.hypot(x - moon.x, y - moon.y);
    if (d < moonR + 0.8 && y <= horizon) r.set(x, y, d < moonR - 1 ? C.cream : C.paper);
    else if (d < moonR * 1.9 && y < horizon && bayer(x, y) < 0.6 - (d - moonR) / (moonR * 2.4)) r.set(x, y, d < moonR * 1.35 ? C.cream : C.blue2);
  }
  // water
  for (let y = horizon; y < H; y++) for (let x = 0; x < W; x++) {
    const d = (y - horizon) / (H - horizon);
    let t = 0.4 + 0.12 * smooth(d * 1.5) + 0.16 * Math.exp(-(y - horizon) / 4);
    const refl = Math.exp(-(((Math.abs(x - moon.x)) / (moonR * 1.25)) ** 2)) * Math.exp(-((y - horizon) / (H - horizon)) * 1.3);
    t += 0.34 * refl;
    r.set(x, y, pickRamp(WATER_RAMP, clamp(t, 0, 1), x, y, 0.85));
  }
  // horizon glints
  for (let x = 0; x < W; x++) if (bayer(x, 3) < 0.55 + 0.4 * Math.exp(-(((x - moon.x) / 12) ** 2))) r.set(x, horizon, C.blue3);
  // reflection
  for (let y = horizon + 2; y < fadeStart + 3; y++) {
    const row = y - horizon;
    const cw = Math.round(4 + row * 0.24 + 1.5 * Math.sin(row * 1.9));
    const jitter = Math.round(1.8 * Math.sin(row * 2.4 + 2));
    for (let k = -cw; k <= cw; k++) {
      const x = moon.x + jitter + k;
      if (bayer(x, y) < 0.52 + 0.34 * Math.cos((k / cw) * Math.PI * 0.5) - row * 0.006) {
        const tone = bayer(x + 1, y + 2);
        r.set(x, y, tone > 0.55 ? C.cream : tone > 0.25 ? C.blue2 : C.blue3);
      }
    }
  }
  // distant hills (right)
  for (let x = 40; x < W; x++) {
    const t = (x - 40) / 38;
    const ridge = horizon - 2 - 6 * smooth(t) - 1.6 * Math.sin(t * 17);
    for (let y = Math.round(ridge); y < horizon + 1; y++) r.set(x, y, pickRamp([C.blue4, C.blue3, C.blue5, C.blue6], clamp((y - ridge) / 8, 0, 1) * 0.8 + 0.1 * t, x, y, 0.85));
  }
  // left headland + silhouettes (compact)
  {
    const baseY = horizon + 3;
    for (let x = 0; x < 34; x++) {
      const top = Math.round(baseY - 3 - 2 * Math.sin((x / 34) * Math.PI));
      for (let y = top; y <= baseY; y++) r.set(x, y, y === top ? C.blue6 : y > baseY - 2 ? C.navy : C.tide);
    }
    palm(r, 3, baseY - 3, 9, -1, C.navy, C.blue6, C.coral);
    palm(r, 7, baseY - 3, 11, 2, C.navy, C.blue6);
    // buildings
    r.rect(11, baseY - 6, 4, 6, C.navy); r.rect(16, baseY - 8, 3, 8, C.navy); r.rect(15, baseY - 11, 1, 3, C.navy);
    r.rect(21, baseY - 5, 4, 5, C.navy); r.rect(26, baseY - 7, 3, 7, C.navy);
    r.set(12, baseY - 4, C.sun); r.set(18, baseY - 5, C.sun); r.set(18, baseY - 2, C.mango); r.set(22, baseY - 3, C.mango); r.set(27, baseY - 4, C.sun);
    // crane
    r.vline(9, baseY - 12, baseY - 1, C.navy); r.vline(13, baseY - 12, baseY - 1, C.navy);
    r.hline(5, 19, baseY - 12, C.navy); r.hline(5, 19, baseY - 11, C.blue6); r.line(9, baseY - 12, 12, baseY - 15, C.navy); r.vline(17, baseY - 10, baseY - 6, C.navy); r.rect(16, baseY - 6, 3, 2, C.coral);
    // lighthouse
    lighthouse(r, 31, baseY, 13, { lit: true });
    // stilt bodega
    stiltHouse(r, 39, baseY + 2, 11, 9, { body: C.tide, bodyLight: C.blue6, roof: C.navy, roofEdge: C.blue5, roofHi: C.blue3, window: C.sun, windowAlt: C.mango, accent: C.coral, bays: 2, lit: [0, 1] });
    reflectStrip(r, 37, baseY + 9, 15, 7, [C.navy, C.tide, C.tide, C.blue6], 11, { seed: 11 });
  }
  // right headland silhouettes + palms
  {
    const bx = 66, baseY = horizon + 2;
    for (let x = bx; x < W; x++) {
      const top = Math.round(baseY - 3 - 5 * smooth((x - bx) / 12));
      for (let y = top; y <= baseY; y++) r.set(x, y, y === top ? C.blue6 : y > baseY - 2 ? C.navy : C.tide);
    }
    palm(r, 69, baseY - 3, 10, -2, C.navy, C.blue6, C.coral);
    palm(r, 74, baseY - 4, 13, 1, C.navy, C.blue6);
  }
  // boats
  sailboat(r, 36, 140, 0.72, { kind: 'sloop' });
  sailboat(r, 53, 143, 0.55, { kind: 'sloop' });
  launch(r, 20, 146, 0.7, { canopy: C.blue3 });
  sailboat(r, 70, 140, 0.52, { kind: 'sloop' });
  sailboat(r, 10, 137, 0.42, { kind: 'sloop' });
  // waves
  waveDashes(r, 0, horizon + 3, W, 26, [C.blue5, C.blue6, C.blue4], { seed: seed + 1, density: 0.035, minLen: 2, maxLen: 6 });
  waveDashes(r, 0, horizon + 10, W, 24, [C.blue4, C.blue5, C.blue3, C.blue6], { seed: seed + 2, density: 0.04, minLen: 2, maxLen: 7 });
  await savePNG(r, `${OUT}/hero-mobile.png`, 5);
}

// Initial batch: hero first, so composition can be reviewed before painting other scenes.
const only = process.argv[2];
if (!only || only === 'hero') {
  await buildHeroDesktop();
  await buildHeroTablet();
  await buildHeroMobile();
  console.log('hero assets written');
}
