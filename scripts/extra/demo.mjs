// Demo scenes for the three-step Cahuita day (244x76 cells, scaled x3 = 732x228).
import { Raster, rgb, rgba, mix, rng, clamp, smooth, bayer, SKY_RAMP, WATER_RAMP, pickRamp, savePNG } from '../pixel.mjs';
import { C, X, paintSky, paintSea, glint, cloudBand, disc, palm, broadleaf, sail, launch, dashes } from './common.mjs';

const OUT = 'public/assets/art';

function bird(r, x, y, c) { r.set(x, y, c); r.set(x + 1, y + 1, c); r.set(x + 2, y, c); r.set(x - 1, y + 1, c); r.set(x + 3, y + 1, c); }

/* -------- Scene 1: carretera a Cahuita -------- */
function bus(r, x, baseY) {
  const top = baseY - 26, by = top + 7, bh = 17;
  // roof rack & luggage
  r.hline(x + 5, x + 39, top + 5, C.navy);
  for (const px of [7, 19, 31, 39]) r.vline(x + px, top + 5, top + 7, C.navy);
  r.rect(x + 9, top + 2, 8, 3, C.blue6); r.rect(x + 19, top + 1, 8, 4, C.sun); r.hline(x + 19, x + 26, top + 3, C.mango);
  r.rect(x + 29, top + 2, 7, 3, C.blue4); r.hline(x + 9, x + 16, top + 2, C.blue5);
  // body
  r.rect(x, by, 45, bh, C.tide);
  r.rect(x + 1, by + 1, 43, 6, C.cream);
  r.rect(x + 1, by + 8, 43, 8, C.coral);
  r.hline(x + 1, x + 43, by + 7, C.sun); r.hline(x + 1, x + 43, by + 15, mix(C.coral, C.ink, 0.3));
  for (let k = 0; k < 5; k++) {
    const wx = x + 4 + k * 8;
    r.rect(wx, by + 2, 5, 4, C.sea); r.set(wx, by + 2, C.blue4); r.set(wx + 1, by + 2, C.blue3); r.set(wx + 2, by + 3, C.blue5);
  }
  r.rect(x + 40, by + 2, 4, 4, C.sea); r.set(x + 41, by + 2, C.blue3);
  // door + panels
  r.rect(x + 5, by + 9, 4, 6, C.tide); r.set(x + 6, by + 10, C.blue4);
  for (let k = 0; k < 4; k++) { const wx = x + 12 + k * 8; r.rect(wx, by + 9, 5, 4, mix(C.coral, C.ink, 0.25)); r.hline(wx, wx + 4, by + 9, C.sun); }
  r.rect(x + 40, by + 10, 2, 2, C.sun); r.rect(x + 42, by + 8, 2, 2, C.mango);
  r.hline(x - 1, x + 46, baseY - 4, C.navy);
  r.rect(x + 1, by + 1, 43, 1, C.paper);
  // wheels
  for (const wx of [9, 35]) {
    r.ellipse(x + wx, baseY - 3.5, 4.6, 4.6, C.navy); r.ellipse(x + wx, baseY - 3.5, 2.3, 2.3, C.blue4); r.set(x + wx, baseY - 4, C.cream);
    r.ellipse(x + wx, baseY - 2, 5.6, 3.2, C.navy); r.ellipse(x + wx, baseY - 3.5, 4.2, 4.2, C.ink); r.ellipse(x + wx, baseY - 3.5, 2, 2, C.blue4); r.set(x + wx, baseY - 4, C.blue2);
  }
}

function demo1() {
  const W = 244, H = 76, hz = 42, r = new Raster(W, H);
  paintSky(r, hz, { top: 0.4, bottom: 0.82, exp: 1.1, glow: { x: 198, y: 15, rx: 28, ry: 18, amt: 0.26 } });
  disc(r, 198, 15, 5.5, C.cream, C.sun, { r: 7, p: 0.45, c: C.blue2 });
  const cc = [C.blue2, C.cream, C.paper, C.blue3];
  cloudBand(r, 14, 66, 10, 1, cc, 3); cloudBand(r, 56, 104, 17, 2, cc, 4); cloudBand(r, 118, 164, 8, 1, cc, 5);
  cloudBand(r, 148, 192, 21, 1, cc, 6); cloudBand(r, 92, 132, 26, 2, cc, 7); cloudBand(r, 4, 36, 25, 1, cc, 8);
  // far hills left
  for (let x = 0; x < 88; x++) {
    const ridge = hz - Math.round(1 + 7 * Math.pow(1 - x / 88, 1.5) + 1.5 * Math.sin(x * 0.22));
    for (let y = ridge; y < hz + 1; y++) r.set(x, y, pickRamp([C.blue5, C.blue4, C.blue4, C.blue3], clamp((y - ridge) / 10) * 0.8 + 0.12 * Math.sin(x * 0.3), x, y, 0.85));
  }
  // sea strip
  paintSea(r, hz, { top: 0.68, bottom: 0.56, glow: { x: 198, rx: 10, amt: 0.22 } });
  glint(r, hz, 198, 18, 0.5);
  // headland right
  for (let x = 184; x < W; x++) {
    const t = (x - 184) / (W - 184);
    const top = Math.round(hz - 2 - 9 * smooth(t * 1.1) - 2 * Math.sin(t * 14));
    for (let y = top; y < hz + 3; y++) r.set(x, y, y === top ? C.blue6 : pickRamp([C.tide, C.navy, C.tide], clamp((y - top) / 12), x, y, 0.8));
  }
  // far palms on headland
  palm(r, 206, hz - 5, 13, -2, C.navy, C.blue6, C.coral);
  palm(r, 226, hz - 6, 15, 2, C.navy, C.blue6);
  // land
  const landTop = (x) => 51 + Math.round(1.6 * Math.sin(x * 0.045) + 1.2 * Math.sin(x * 0.11 + 1));
  const grassRamp = [X.grassLight, X.grassMid, X.grass, mix(X.grass, C.ink, 0.45)];
  for (let x = 0; x < W; x++) for (let y = landTop(x); y < H; y++) r.set(x, y, pickRamp(grassRamp, clamp((y - landTop(x)) / 26), x, y, 0.85));
  // road
  const roadL = (y) => 0 + 92 * ((76 - y) / 25), roadR = (y) => 62 + 59 * ((76 - y) / 25);
  for (let y = 51; y < H; y++) {
    const xl = Math.round(roadL(y)), xr = Math.round(roadR(y));
    for (let x = Math.max(0, xl); x <= Math.min(W - 1, xr); x++) {
      const edge = x - xl < 2 || xr - x < 2;
      r.set(x, y, edge ? X.sandDark : pickRamp([X.sandLight, X.sand, X.sand, X.sandDark], edge ? 1 : bayer(x, y) < 0.25 ? 0.4 : 0.75, x, y, 0.6));
    }
  }
  for (let k = 0; k < 12; k++) {
    const t = k / 11, y = 75 - 23 * t, cx = Math.round(31 + 75.5 * t);
    if (k % 2 === 0) { r.vline(cx, Math.round(y - 4 + t * 2.5), Math.round(y), C.cream); r.vline(cx + 1, Math.round(y - 3 + t * 2.5), Math.round(y), C.sun); }
  }
  // roadside stilt house
  const hx = 44, hy = 52;
  r.poly([[hx, hy - 9], [hx + 11, hy - 16], [hx + 22, hy - 9], [hx + 21, hy - 7], [hx + 1, hy - 7]], C.navy);
  r.hline(hx, hx + 22, hy - 7, C.coral);
  r.rect(hx + 3, hy - 7, 16, 5, C.tide); r.hline(hx + 3, hx + 18, hy - 7, C.blue6);
  r.rect(hx + 6, hy - 5, 3, 3, C.sun); r.rect(hx + 14, hy - 5, 3, 3, C.blue4);
  for (const px of [hx + 3, hx + 8, hx + 13, hx + 18]) r.vline(px, hy - 2, hy + 2, C.navy);
  // park arch on the right of the road
  const ax = 150, ay = 52;
  r.vline(ax, ay - 19, ay, X.woodDark); r.vline(ax + 1, ay - 19, ay, X.woodLight);
  r.vline(ax + 26, ay - 19, ay, X.woodDark); r.vline(ax + 27, ay - 19, ay, X.woodLight);
  r.rect(ax - 3, ay - 22, 34, 3, C.navy); r.hline(ax - 3, ax + 30, ay - 22, C.blue6);
  r.rect(ax + 7, ay - 21, 14, 4, C.coral); r.hline(ax + 8, ax + 19, ay - 21, C.cream); r.rect(ax + 9, ay - 19, 10, 1, C.sun);
  for (const px of [ax - 2, ax + 28]) { r.vline(px, ay - 19, ay - 14, C.blue4); r.rect(px - 1, ay - 19, 3, 2, C.sun); }
  // foliage right of the arch
  broadleaf(r, 198, 48, 10, 6, C.navy, C.tide, C.coral, 14);
  broadleaf(r, 218, 46, 12, 6, C.navy, C.greenDark, C.mango, 15);
  broadleaf(r, 236, 48, 10, 6, C.navy, C.tide, null, 16);
  // palms foreground
  palm(r, 9, 68, 42, 5, C.navy, C.blue6, C.coral);
  palm(r, 25, 62, 30, -3, C.navy, C.tide, null);
  palm(r, 226, 62, 36, -4, C.navy, C.blue6, C.coral);
  palm(r, 240, 64, 28, 2, C.navy, C.tide, null);
  // bus on the road
  bus(r, 62, 67);
  // foreground bushes & flowers
  broadleaf(r, 18, 73, 16, 5, C.navy, X.greenDark, C.coral, 21);
  broadleaf(r, 228, 73, 18, 5, C.navy, X.greenDark, C.sun, 22);
  for (const [fx, fy, fc] of [[14, 70, C.coral], [34, 73, C.sun], [214, 71, C.coral], [236, 72, C.sun], [128, 60, C.sun], [142, 58, C.coral]]) { r.set(fx, fy, fc); r.set(fx + 1, fy, fc); r.set(fx, fy + 1, mix(fc, C.ink, 0.2)); }
  // grass tufts
  const rand = rng(19);
  for (let i = 0; i < 90; i++) { const x = Math.floor(rand() * W), y = Math.floor(56 + rand() * 18); if (x < 62 || x > 118) { r.set(x, y, X.grassLight); r.set(x, y + 1, X.grass); } }
  // birds
  bird(r, 118, 15, C.paper); bird(r, 128, 11, C.paper); bird(r, 140, 19, C.blue2);
  return r;
}

/* -------- Scene 2: arrecife en Punta Cahuita -------- */
function fish(r, cx, cy, dir, col, accent, s = 1) {
  const rx = Math.round(4 * s), ry = Math.round(2.2 * s) + 1;
  r.ellipse(cx, cy, rx, ry, col);
  r.poly([[cx - dir * (rx - 1), cy], [cx - dir * (rx + 3 * s), cy - Math.round(3 * s)], [cx - dir * (rx + 3 * s), cy + Math.round(3 * s)]], accent);
  r.ellipse(cx, cy - 0.5, rx - 1.5, Math.max(1, ry - 1.2), mix(col, C.paper, 0.3));
  r.rect(cx + dir * (rx - 2), cy - 1, Math.max(1, Math.round(1 * s)), Math.max(1, Math.round(1 * s)), C.navy);
  r.hline(cx - 1, cx + 2, cy + 1, accent);
}

function demo2() {
  const W = 244, H = 76, surf = 26, r = new Raster(W, H);
  paintSky(r, surf + 2, { top: 0.34, bottom: 0.72, glow: { x: 52, y: 10, rx: 26, ry: 16, amt: 0.3 } });
  disc(r, 52, 10, 5, C.cream, C.sun, { r: 7, p: 0.45, c: C.blue2 });
  const cc = [C.blue2, C.cream, C.paper, C.blue3];
  cloudBand(r, 84, 124, 6, 1, cc, 31); cloudBand(r, 130, 176, 11, 2, cc, 32); cloudBand(r, 10, 36, 17, 1, cc, 33); cloudBand(r, 180, 220, 4, 1, cc, 34);
  // headland right with lighthouse
  for (let x = 166; x < W; x++) {
    const t = (x - 166) / (W - 166);
    const top = Math.round(surf - 1 - 9 * smooth(t * 1.15) - 1.8 * Math.sin(t * 16));
    for (let y = top; y < surf + 2; y++) {
      const f = (y - top) / 12;
      r.set(x, y, y === top ? C.blue6 : pickRamp([C.blue4, C.blue5, C.tide, C.navy], clamp(f * 1.1 + 0.12 * Math.sin(x * 0.5), 0, 1), x, y, 0.8));
    }
  }
  palm(r, 192, surf - 4, 13, -2, C.navy, C.blue6, C.coral);
  palm(r, 216, surf - 7, 15, 2, C.navy, C.blue6);
  // lighthouse
  const lx = 232, ly = surf - 12;
  for (let i = 0; i < 12; i++) { const w = i < 3 ? 4 : 3; r.hline(lx - (w >> 1), lx - (w >> 1) + w, ly - i + 11, Math.floor(i / 3) % 2 ? C.sea : C.paper); }
  r.rect(lx - 3, ly - 3, 6, 2, C.navy); r.rect(lx - 2, ly - 6, 4, 3, C.navy); r.rect(lx - 1, ly - 5, 2, 2, C.sun); r.poly([[lx - 2, ly - 6], [lx, ly - 8], [lx + 2, ly - 6]], C.coral);
  // beach at base
  for (let x = 172; x < W; x++) for (let y = surf - 1; y < surf + 2; y++) if (bayer(x, y) < 0.6) r.set(x, y, X.sand);
  // surface water band
  paintSea(r, surf, { top: 0.64, bottom: 0.5, glow: { x: 52, rx: 12, amt: 0.3 } });
  for (let y = surf; y < 38; y++) for (let x = 0; x < W; x++) {
    const d = (y - surf) / 12;
    const base = pickRamp([C.blue6, C.sea, C.blue6, C.blue5, C.blue5], clamp(0.25 + d * 0.45 + 0.15 * Math.sin(x * 0.09 + y * 0.5), 0, 1), x, y, 0.85);
    r.set(x, y, base);
  }
  // underwater body
  for (let y = 38; y < H; y++) for (let x = 0; x < W; x++) {
    const d = (y - 38) / (H - 38);
    let t = 0.5 - 0.24 * d;
    t += 0.22 * Math.exp(-(((x - 52) / 26) ** 2)) * (0.4 + d);
    const c = pickRamp([X.tealDark, C.blue6, C.sea, C.tide, C.navy, C.navy, C.ink], clamp(t + 0.06 * Math.sin(x * 0.07 + y * 0.2), 0, 1), x, y, 0.85);
    r.set(x, y, c);
  }
  // sunlight rays in the water
  for (const [rx, rw] of [[40, 14], [86, 10], [118, 16], [156, 9], [196, 12]]) {
    for (let y = surf + 2; y < 72; y++) {
      const d = (y - surf) / 46, cx = rx + d * 26, w = rw * (1 + d * 1.2) / 2;
      for (let x = Math.round(cx - w); x <= cx + w; x++) {
        const p = 0.3 * (1 - d * 0.75) * (1 - Math.abs(x - cx) / Math.max(1, w));
        if (bayer(x, y) < p) r.set(x, y, bayer(x + 1, y) < 0.4 ? C.blue4 : C.blue3);
      }
    }
  }
  // surface shimmer
  glint(r, surf, 52, 20, 0.6, [C.blue2, C.cream, C.blue3]);
  dashes(r, surf + 1, surf + 3, [C.blue2, C.blue3, C.cream], { seed: 17, density: 0.36, minLen: 2, maxLen: 4 });
  // launch + diver flag
  launch(r, 56, surf - 1, 1.9, { canopy: C.cream, canopyShade: C.blue3, hull: C.navy, edge: C.blue6, refl: false });
  r.vline(96, surf - 10, surf - 1, C.navy); r.poly([[96, surf - 10], [105, surf - 8], [96, surf - 5]], C.coral); r.px = null;
  // snorkeller
  const sx = 132, sy = surf - 1;
  r.ellipse(sx, sy, 5, 1.6, C.sun); r.rect(sx + 3, sy - 2, 3, 2, C.navy); r.set(sx + 4, sy - 2, C.blue4); r.vline(sx + 6, sy - 5, sy - 2, C.coral);
  r.ln = null;
  r.line(sx - 5, sy + 1, sx - 9, sy + 2, C.sun); r.line(sx - 9, sy + 1, sx - 11, sy + 2, C.coral);
  for (const [px, py, pw] of [[sx - 12, sy + 2, 5], [sx - 16, sy + 1, 4], [sx + 8, sy + 1, 5]]) r.hline(px, px + pw, py, C.blue2);
  // reef floor
  for (const [cx, cy, rx, ry, c1, c2] of [[28, 73, 26, 7, C.blue6, C.navy], [96, 75, 30, 6, X.tealDark, C.navy], [176, 74, 32, 7, C.blue6, C.navy], [230, 72, 16, 8, C.tide, C.ink]]) {
    for (let y = cy - ry; y <= Math.min(H - 1, cy + ry); y++) for (let x = cx - rx; x <= cx + rx; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (d <= 1) r.set(x, y, bayer(x, y) < 0.55 - d * 0.2 ? c1 : c2);
    }
  }
  // corals
  const rand = rng(55);
  // brain corals
  for (const [cx, cy, rx, ry, c] of [[22, 70, 9, 5, C.teal], [86, 72, 11, 5, C.blue4], [150, 73, 9, 4.5, C.teal], [214, 70, 10, 5, C.blue5]]) {
    r.ellipse(cx, cy, rx, ry, c);
    for (let i = 0; i < rx * ry * 1.1; i++) { const x = cx + Math.round((rand() * 2 - 1) * rx * 0.8), y = cy + Math.round((rand() * 2 - 1) * ry * 0.7); if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 0.85) r.set(x, y, rand() < 0.5 ? mix(c, C.paper, 0.35) : mix(c, C.ink, 0.3)); }
  }
  // branching fan corals
  const fan = (bx, by, h, c, c2, seed) => {
    const rr = rng(seed);
    const branch = (x, y, ang, len, oct) => {
      let px = x, py = y;
      for (let i = 0; i < len; i++) {
        px += Math.cos(ang); py += Math.sin(ang);
        r.set(Math.round(px), Math.round(py), i % 3 === 0 ? c2 : c);
        if (oct > 0 && i > len * 0.35 && i % 3 === 0) branch(px, py, ang + (rr() < 0.5 ? 1 : -1) * (0.5 + rr() * 0.4), len * 0.5, oct - 1);
      }
    };
    for (const a of [-2.0, -1.5, -1.05]) branch(bx, by, a + (rr() - 0.5) * 0.2, h, 2);
  };
  fan(48, 75, 18, C.coral, C.sun, 3); fan(120, 75, 17, C.coral, C.cream, 4); fan(190, 74, 16, C.mango, C.sun, 5);
  // tube corals
  for (const [tx, ty, n, c] of [[66, 72, 3, C.mango], [138, 70, 3, C.coral], [234, 68, 3, C.sun]]) {
    for (let k = 0; k < n; k++) { const h = 4 + k * 2; r.rect(tx + k * 3, ty - h, 3, h + 3, c); r.hline(tx + k * 3, tx + k * 3 + 2, ty - h, mix(c, C.paper, 0.4)); r.set(tx + k * 3 + 1, ty - h, C.navy); }
  }
  // sea grass
  for (let i = 0; i < 26; i++) {
    const bx = 160 + Math.floor(rand() * 40), h = 5 + Math.floor(rand() * 8);
    for (let k = 0; k < h; k++) r.set(bx + Math.round(Math.sin(k * 0.5 + i) * 1.2), 75 - k, k % 3 === 0 ? X.grassLight : X.teal);
  }
  // fish
  fish(r, 74, 48, 1, C.cream, C.sun, 1); fish(r, 98, 42, -1, C.sun, C.mango, 0.9);
  fish(r, 60, 58, 1, C.coral, C.sun, 1.1); fish(r, 112, 55, -1, C.cream, C.coral, 0.85);
  fish(r, 150, 47, 1, C.sun, C.coral, 1); fish(r, 166, 40, -1, C.cream, C.mango, 0.8);
  fish(r, 132, 65, 1, C.mango, C.coral, 1.1); fish(r, 186, 57, -1, C.cream, C.sun, 0.95);
  fish(r, 44, 45, 1, C.sun, C.coral, 0.8); fish(r, 212, 60, 1, C.sun, C.coral, 1);
  // bubbles
  for (const [bx, by] of [[136, 21], [138, 17], [134, 13], [140, 10], [106, 30], [108, 34], [86, 36], [88, 33]]) { r.set(bx, by, C.cream); r.set(bx + 1, by, C.blue2); r.set(bx, by + 1, C.blue2); }
  return r;
}

/* -------- Scene 3: Puerto Vargas al atardecer -------- */
function demo3() {
  const W = 244, H = 76, hz = 40, r = new Raster(W, H);
  paintSky(r, hz, { top: 0.2, bottom: 0.54, glow: { x: 150, y: 36, rx: 36, ry: 20, amt: 0.44 } });
  disc(r, 150, 37, 6.2, C.cream, C.sun, { r: 9, p: 0.45, c: C.blue2 });
  cloudBand(r, 112, 146, 22, 1, [C.blue3, C.sun, C.cream, C.blue2], 51);
  cloudBand(r, 146, 184, 19, 2, [C.blue3, C.sun, C.cream, C.blue2], 52);
  cloudBand(r, 90, 128, 9, 1, [C.blue4, C.blue3, C.blue5], 53);
  cloudBand(r, 150, 190, 8, 2, [C.blue4, C.blue3, C.blue4], 54);
  cloudBand(r, 20, 64, 13, 1, [C.blue5, C.blue4, C.blue3], 55);
  cloudBand(r, 196, 236, 27, 1, [C.blue4, C.sun, C.cream], 56);
  // distant hills
  for (let x = 188; x < W; x++) {
    const t = (x - 188) / (W - 188);
    const top = Math.round(hz - 1 - 5 * smooth(t * 1.2) - 1.4 * Math.sin(t * 15));
    for (let y = top; y < hz + 2; y++) r.set(x, y, y === top ? C.blue5 : pickRamp([C.blue6, C.blue6, C.tide], clamp((y - top) / 9), x, y, 0.8));
  }
  // sea
  paintSea(r, hz, { top: 0.48, bottom: 0.34, glow: { x: 150, rx: 11, amt: 0.4 } });
  glint(r, hz, 150, 22, 0.55);
  for (let y = hz + 1; y < 62; y++) for (let x = 132; x <= 168; x++) {
    const p = 0.62 * Math.exp(-(((x - 150) / 7.5) ** 2)) * Math.exp(-(y - hz) / 20);
    if (bayer(x, y) < p) r.set(x, y, bayer(x + 1, y) > 0.45 ? C.cream : C.sun);
  }
  // tiny sailboat near sun
  sail(r, 186, 41, 0.42, { refl: true });
  // wetland foreground
  const landTop = (x) => 53 + Math.round(1.8 * Math.sin(x * 0.07 + 1) + 1.2 * Math.sin(x * 0.19));
  const greenRamp = [X.grass, mix(X.grass, C.ink, 0.35), C.navy, C.ink];
  for (let x = 0; x < W; x++) for (let y = landTop(x); y < H; y++) r.set(x, y, pickRamp(greenRamp, clamp((y - landTop(x)) / 22), x, y, 0.85));
  // lagoon
  const lag = (x, y) => ((x - 132) / 84) ** 2 + ((y - 63) / 8.5) ** 2;
  for (let y = 54; y < H; y++) for (let x = 44; x < 222; x++) {
    const d = lag(x, y);
    if (d <= 1) {
      let t = 0.5 - 0.22 * ((y - 54) / 22) + 0.05 * d;
      t += 0.3 * Math.exp(-(((x - 150) / 9) ** 2)) * Math.exp(-(y - 56) / 14);
      r.set(x, y, pickRamp([C.sun, C.cream, C.blue3, C.blue4, C.blue5, C.blue6, C.tide], clamp(t, 0, 1), x, y, 0.8));
    }
  }
  // reflections of sun in lagoon
  for (let y = 56; y < 70; y++) for (let x = 136; x <= 164; x++) {
    const p = 0.5 * Math.exp(-(((x - 150) / 7) ** 2)) * Math.exp(-(y - 56) / 16);
    if (lag(x, y) < 0.92 && bayer(x, y) < p) r.set(x, y, bayer(x + 1, y) > 0.45 ? C.cream : C.sun);
  }
  // boardwalk: near segment
  for (let y = 56; y < H; y++) {
    const t = (76 - y) / 20;
    const xl = 14 + 140 * t, xr = 58 + 112 * t;
    for (let x = Math.round(xl); x <= Math.round(xr); x++) {
      const joint = (y + Math.round((x - xl) * 0.12)) % 3 === 0;
      const edge = x - xl < 1.6 || xr - x < 1.6;
      const c = edge ? X.woodDark : joint ? (bayer(x, y) < 0.65 ? X.wood : X.woodDark) : (bayer(x, y) < 0.4 ? X.sandLight : X.woodLight);
      r.set(x, y, c);
    }
  }
  // far segment
  for (let x = 152; x <= 222; x++) {
    const t = (x - 152) / 70;
    const cy = 55.6 - t * 2.6, half = 2.2 - t * 1.2;
    for (let y = Math.round(cy - half); y <= Math.round(cy + half); y++) r.set(x, y, (x % 3 === 0) ? X.wood : X.sandLight);
    r.set(x, Math.round(cy - half), X.woodDark);
  }
  // railing on the near segment
  const rail = [];
  for (const t of [0.02, 0.16, 0.32, 0.48, 0.64, 0.8, 0.96]) {
    const y = Math.round(76 - t * 20), xr = Math.round(58 + 112 * t) - 1;
    rail.push([xr, y]);
    r.vline(xr, y - 6, y, X.woodDark); r.vline(xr + 1, y - 5, y, X.wood);
    r.rect(xr - 1, y - 7, 4, 1, C.navy);
  }
  for (let i = 0; i < rail.length - 1; i++) {
    const [x1, y1] = rail[i], [x2, y2] = rail[i + 1];
    const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
    for (let s = 0; s <= steps; s++) { const x = Math.round(x1 + (x2 - x1) * s / steps), y = Math.round(y1 - 6 + (y2 - y1) * s / steps); r.set(x, y, X.woodDark); r.set(x, y + 1, X.wood); }
  }
  // herons
  bird(r, 92, 17, C.paper); bird(r, 108, 24, C.cream); bird(r, 72, 27, C.blue2); bird(r, 124, 15, C.paper);
  // standing heron in the lagoon
  const hx = 104, hy = 62;
  r.vline(hx, hy, hy + 5, C.navy); r.vline(hx + 2, hy, hy + 5, C.navy); r.vline(hx + 4, hy, hy + 5, C.navy);
  r.ellipse(hx + 2, hy - 2, 4, 2.2, C.paper); r.set(hx + 5, hy - 4, C.paper); r.set(hx + 6, hy - 5, C.paper); r.poly([[hx + 6, hy - 6], [hx + 11, hy - 5], [hx + 6, hy - 5]], C.sun); r.set(hx + 7, hy - 5, C.navy);
  // palms & foliage
  palm(r, 16, 68, 38, 5, C.navy, C.blue6, C.coral);
  palm(r, 42, 64, 27, -3, C.navy, C.tide);
  palm(r, 228, 62, 34, -4, C.navy, C.blue6, C.coral);
  palm(r, 240, 65, 24, 2, C.navy, C.tide);
  broadleaf(r, 10, 72, 18, 6, C.navy, X.grass, C.coral, 61);
  broadleaf(r, 230, 72, 20, 7, C.navy, X.grass, C.mango, 62);
  broadleaf(r, 196, 68, 12, 4, C.navy, X.grass, null, 63);
  // reeds
  const rand = rng(63);
  for (let i = 0; i < 46; i++) {
    const bx = 46 + Math.floor(rand() * 170), h = 4 + Math.floor(rand() * 8);
    for (let k = 0; k < h; k++) { const x = bx + Math.round(Math.sin(k * 0.5 + i) * 1.2), y = 70 - k; if (r.get(x, y)[3] < 255 || r.get(x, y)[0] < 80) r.set(x, y, k % 3 === 0 ? X.grassLight : C.navy); }
  }
  return r;
}

export async function buildDemo() {
  await savePNG(demo1(), `${OUT}/demo-1.png`, 3);
  await savePNG(demo2(), `${OUT}/demo-2.png`, 3);
  await savePNG(demo3(), `${OUT}/demo-3.png`, 3);
  console.log('demo scenes written');
}
