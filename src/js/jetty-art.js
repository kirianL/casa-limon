// Shared Puerto Limón waterfront pixel-art renderer (480x96 virtual pixels).
// Used by scripts/extra/fleet-jetty.mjs (static PNG fallbacks) and src/js/jetty.js (Kontra.js live canvas).

export const JETTY_W = 480;
export const JETTY_H = 96;
export const HORIZON_Y = 62;

export const PAL = {
  ocean: "#164A2B",
  tide: "#103A22",
  navy: "#0A2817",
  ink: "#08130D",
  greenDark: "#1B4426",
  green: "#2F6B3A",
  blue6: "#23643B",
  blue5: "#3B8354",
  blue4: "#63A678",
  blue3: "#9CC7A8",
  blue2: "#D2E6D5",
  paper: "#FEFEFE",
  cream: "#FFF6DE",
  sun: "#FFE6A0",
  mango: "#F3AE4B",
  coral: "#F06B4D",
  coralDark: "#C94A36",
  wood: "#5C4A46",
  woodLight: "#8B6F5C",
  woodDark: "#3B2C28",
  stone: "#46584B",
  stoneHi: "#7D9282",
};

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

export function bayer(x, y) {
  return (BAYER4[y & 3][x & 3] + 0.5) / 16;
}

export const LANDMARKS = [
  {
    id: "crane",
    x: 52,
    y: 12,
    w: 80,
    h: 50,
    panX: 68,
    es: "Grúa del muelle de Limón",
    en: "Port of Limón gantry crane",
  },
  {
    id: "blackstar",
    x: 134,
    y: 18,
    w: 74,
    h: 44,
    panX: 16,
    es: "Edificio Black Star Line (1922)",
    en: "Black Star Line building (1922)",
  },
  {
    id: "kiosco",
    x: 209,
    y: 15,
    w: 60,
    h: 47,
    panX: 0,
    es: "Kiosco del Parque Vargas",
    en: "Parque Vargas Kiosk",
  },
  {
    id: "pier",
    x: 270,
    y: 48,
    w: 48,
    h: 32,
    panX: -12,
    es: "Muelle y guirnalda",
    en: "Timber pier & lights",
  },
  {
    id: "uvita",
    x: 318,
    y: 20,
    w: 50,
    h: 44,
    panX: -54,
    es: "Faro de Isla Uvita",
    en: "Isla Uvita Lighthouse",
  },
];

export function createCanvasPainter(ctx, minX = 0, maxX = JETTY_W, height = JETTY_H) {
  let lastKey = "";
  const useColor = (key) => {
    const color = PAL[key] || key;
    if (color !== lastKey) {
      ctx.fillStyle = color;
      lastKey = color;
    }
  };
  return {
    set(x, y, key) {
      const ix = Math.round(x);
      const iy = Math.round(y);
      if (ix < minX || iy < 0 || ix >= maxX || iy >= height) return;
      useColor(key);
      ctx.fillRect(ix, iy, 1, 1);
    },
    rect(x, y, w, h, key) {
      const ix = Math.round(x);
      const iy = Math.round(y);
      const iw = Math.round(w);
      const ih = Math.round(h);
      if (iw <= 0 || ih <= 0 || ix >= maxX || iy >= height || ix + iw <= minX || iy + ih <= 0) return;
      useColor(key);
      ctx.fillRect(ix, iy, iw, ih);
    },
    hline(x0, x1, y, key) {
      const start = Math.round(Math.min(x0, x1));
      const end = Math.round(Math.max(x0, x1));
      this.rect(start, Math.round(y), end - start + 1, 1, key);
    },
    vline(x, y0, y1, key) {
      const start = Math.round(Math.min(y0, y1));
      const end = Math.round(Math.max(y0, y1));
      this.rect(Math.round(x), start, 1, end - start + 1, key);
    },
    line(x0, y0, x1, y1, key) {
      let ix0 = Math.round(x0);
      let iy0 = Math.round(y0);
      const ix1 = Math.round(x1);
      const iy1 = Math.round(y1);
      const dx = Math.abs(ix1 - ix0);
      const sx = ix0 < ix1 ? 1 : -1;
      const dy = -Math.abs(iy1 - iy0);
      const sy = iy0 < iy1 ? 1 : -1;
      let err = dx + dy;
      for (;;) {
        this.set(ix0, iy0, key);
        if (ix0 === ix1 && iy0 === iy1) break;
        const e2 = 2 * err;
        if (e2 >= dy) {
          err += dy;
          ix0 += sx;
        }
        if (e2 <= dx) {
          err += dx;
          iy0 += sy;
        }
      }
    },
  };
}

function clamp(v, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function smooth(t) {
  const c = clamp(t);
  return c * c * (3 - 2 * c);
}

function disc(px, cx, cy, r, fill, edge = null, halo = null) {
  const span = Math.ceil(r + (halo ? halo.r : 1));
  for (let y = Math.floor(cy - span); y <= Math.ceil(cy + span); y++) {
    for (let x = Math.floor(cx - span); x <= Math.ceil(cx + span); x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d <= r + 0.15) {
        px.set(x, y, edge && d > r - 0.85 ? edge : fill);
      } else if (halo && d <= r + halo.r) {
        const p = halo.p * (1 - (d - r) / halo.r);
        if (bayer(x, y) < p) px.set(x, y, halo.c);
      }
    }
  }
}

export function paintAtmosphereAndSea(px, width, { lit = false, moonX = 396 } = {}) {
  // 1. Sky with seamless Bayer fade into .a-cta's ocean green above y = 12
  for (let y = 0; y < HORIZON_Y; y++) {
    const fadeIn = smooth(clamp((y - 2) / 14));
    const dusk = clamp((y - 12) / (HORIZON_Y - 12));
    for (let x = 0; x < width; x++) {
      if (y < 14 && bayer(x, y) >= fadeIn) continue;
      let col = "ocean";
      if (dusk > 0.78) {
        col = bayer(x, y) < (dusk - 0.78) / 0.22 ? "blue6" : "ocean";
      } else if (dusk > 0.34) {
        col = bayer(x + 1, y) < (dusk - 0.34) / 0.44 ? "ocean" : "tide";
      } else if (y >= 10) {
        col = bayer(x, y) < dusk / 0.34 ? "tide" : "ocean";
      }
      px.set(x, y, col);
    }
  }

  // Horizon dusk glow around moon quadrant
  for (let y = HORIZON_Y - 10; y < HORIZON_Y; y++) {
    const falloffY = (HORIZON_Y - y) / 10;
    for (let x = moonX - 44; x < moonX + 46; x++) {
      const dist = Math.abs(x - moonX) / 42;
      const p = (1 - falloffY) * 0.42 * (1 - dist * dist);
      if (p > 0 && bayer(x, y) < p) px.set(x, y, "blue5");
    }
  }

  // 2. Caribbean Sea (y = 62..95)
  for (let y = HORIZON_Y; y < JETTY_H; y++) {
    const depth = (y - HORIZON_Y) / (JETTY_H - HORIZON_Y);
    for (let x = 0; x < width; x++) {
      let col = "navy";
      if (depth < 0.25) {
        col = bayer(x, y) < depth * 4 ? "tide" : "greenDark";
      } else if (depth < 0.6) {
        col = bayer(x + 1, y) < (depth - 0.25) / 0.35 ? "navy" : "tide";
      } else {
        col = bayer(x, y) < (depth - 0.6) / 0.4 ? "ink" : "navy";
      }
      px.set(x, y, col);
    }
  }

  // Horizon glint + twilight sea surface dashes + moon reflection column
  for (let x = 0; x < width; x++) {
    const nearMoon = Math.exp(-(((x - moonX) / 34) ** 2));
    if (bayer(x, HORIZON_Y) < 0.45 + nearMoon * 0.48) {
      px.set(x, HORIZON_Y, nearMoon > 0.42 ? "cream" : "blue4");
    }
  }
  for (let y = HORIZON_Y + 2; y < JETTY_H - 6; y += 3) {
    for (let x = 6; x < width - 8; x += 11) {
      const n = ((x * 37 + y * 19) % 13) / 13;
      if (n < 0.36 && y < HORIZON_Y + 14) {
        const len = 2 + (x % 3);
        px.hline(x, x + len, y, n < 0.16 ? "blue5" : "blue6");
      } else if (n > 0.78) {
        px.hline(x + 2, x + 4, y + 1, "green");
      }
    }
  }
  for (let y = HORIZON_Y + 1; y < JETTY_H - 3; y++) {
    for (let x = moonX - 18; x <= moonX + 18; x++) {
      const p = 0.62 * Math.exp(-(((x - moonX) / 8) ** 2)) * Math.exp(-(y - HORIZON_Y) / (lit ? 24 : 18));
      if (bayer(x, y) < p) {
        px.set(x, y, bayer(x + 1, y) > 0.55 ? "cream" : "blue3");
      }
    }
  }
}

export function paintLimonBackdrop(px, { lit = false, includeDynamic = false, skipSkySea = false, rightExtendTo = JETTY_W } = {}) {
  if (!skipSkySea) {
    paintAtmosphereAndSea(px, JETTY_W, { lit, moonX: 396 });
  }

  // Faint evening cloud wisps
  const clouds = [
    [18, 17, 48],
    [262, 13, 294],
    [416, 19, 458],
  ];
  for (const [x0, y, x1] of clouds) {
    for (let x = x0; x <= x1; x++) {
      const edge = x < x0 + 5 || x > x1 - 5;
      if (bayer(x, y) < (edge ? 0.35 : 0.7)) px.set(x, y, "blue6");
      if (!edge && bayer(x + 2, y + 1) < 0.45) px.set(x, y + 1, "blue5");
    }
  }

  // Moon at x=396, y=17 (keeps halo clear of top fade)
  disc(px, 396, 17, 4.2, "cream", "sun", { r: lit ? 9 : 6, p: lit ? 0.5 : 0.34, c: "blue4" });
  px.rect(394, 15, 2, 2, "paper");

  // Distant southern Caribbean headland (far right bay framing, extends seamlessly past 480 on ultrawide)
  for (let x = 428; x < rightExtendTo; x++) {
    const t = Math.min(1, (x - 428) / 52);
    const wave = Math.sin(x * 0.24) * 0.85;
    const taper = x > JETTY_W ? smooth(Math.max(0, 1 - (x - JETTY_W) / 96)) : 1;
    const top = Math.round(HORIZON_Y - (1 + 3.6 * smooth(t * 1.15) + wave) * taper);
    for (let y = top; y <= HORIZON_Y; y++) {
      if (y < HORIZON_Y) px.set(x, y, y === top ? "blue6" : "tide");
    }
  }
  // Tiny distant cape house / buoy dot
  px.set(452, HORIZON_Y - 5, lit ? "mango" : "blue4");

  // 3. Port Apron & Tajamar Stone Seawall (x = 48..272, y = 60..63)
  px.rect(50, 60, 222, 3, "stone");
  px.hline(50, 271, 60, "stoneHi");
  px.hline(50, 271, 63, "ink");
  for (let x = 54; x < 270; x += 6) {
    px.set(x, 61, "ink");
    px.set(x + 1, 62, "navy");
  }

  // 4. Landmark 1: Puerto Limón Gantry Crane & Containers (x = 52..130, y = 14..60)
  // Left & right A-frame gantry legs
  px.rect(76, 26, 3, 34, "blue5");
  px.vline(76, 26, 59, "blue3");
  px.vline(78, 26, 59, "navy");
  px.rect(103, 26, 3, 34, "blue5");
  px.vline(103, 26, 59, "blue3");
  px.vline(105, 26, 59, "navy");
  // Bogie wheel bases on port quay
  px.rect(74, 58, 7, 2, "ink");
  px.rect(101, 58, 7, 2, "ink");
  // X-bracing between gantry legs
  px.line(79, 29, 102, 43, "blue4");
  px.line(102, 29, 79, 43, "blue4");
  px.line(79, 44, 102, 57, "blue6");
  px.line(102, 44, 79, 57, "blue6");
  px.hline(78, 103, 43, "blue3");
  // Top apex mast + cable stays
  px.rect(88, 14, 4, 12, "blue4");
  px.vline(88, 14, 25, "blue2");
  px.vline(91, 14, 25, "navy");
  px.set(90, 12, lit ? "coral" : "blue3"); // Aviation warning beacon
  px.line(88, 15, 56, 24, "blue3");
  px.line(91, 15, 128, 24, "blue3");
  // Horizontal lattice boom (x = 54..130, y = 24..26)
  px.hline(54, 130, 24, "blue2");
  px.hline(54, 130, 25, "blue5");
  px.hline(54, 130, 26, "navy");
  for (let x = 56; x <= 128; x += 4) px.set(x, 25, "ink");
  // Machinery house & counterweight block at landward boom tail
  px.rect(112, 20, 14, 4, "coralDark");
  px.hline(112, 125, 20, "coral");
  px.rect(115, 21, 3, 2, lit ? "sun" : "blue3");
  // Stacked port shipping containers on apron
  const paintContainer = (cx, cy, w, h, body, hi, dk) => {
    px.rect(cx, cy, w, h, body);
    px.hline(cx, cx + w - 1, cy, hi);
    px.hline(cx, cx + w - 1, cy + h - 1, dk);
    for (let x = cx + 2; x < cx + w - 1; x += 3) px.vline(x, cy + 1, cy + h - 2, dk);
  };
  paintContainer(81, 52, 20, 8, "coralDark", "coral", "ink");
  paintContainer(83, 46, 16, 6, "mango", "sun", "woodDark");
  paintContainer(108, 52, 18, 8, "blue5", "blue3", "navy");
  if (includeDynamic) {
    drawCraneRig(px, { craneT: 0, lit });
  }

  // 5. Landmark 2: Edificio Black Star Line (1922) (x = 136..206, y = 20..60)
  // Terracotta corrugated hip roof (main span x = 138..204, y = 25..34)
  for (let row = 0; row < 10; row++) {
    const y = 25 + row;
    const inset = Math.max(0, Math.round((9 - row) * 1.1));
    const x0 = 138 + inset;
    const x1 = 204 - inset;
    px.hline(x0, x1, y, row % 2 === 0 ? "coralDark" : "coral");
    px.set(x0, y, "woodDark");
    px.set(x1, y, "woodDark");
  }
  px.hline(137, 205, 34, "ink"); // Deep veranda shadow eave
  // Central raised pediment gable (apex 171,20)
  for (let row = 0; row <= 12; row++) {
    const y = 20 + row;
    const half = Math.round(row * 1.15);
    px.hline(171 - half, 171 + half, y, row < 2 ? "cream" : "coral");
    px.set(171 - half, y, "cream");
    px.set(171 + half, y, "cream");
    if (row >= 4 && half > 2) {
      px.hline(171 - half + 2, 171 + half - 2, y, "cream");
    }
  }
  px.rect(169, 25, 4, 4, lit ? "sun" : "navy"); // Attic gable diamond window
  px.hline(168, 174, 29, "wood");

  // Two-story Caribbean timber veranda facade (x = 140..202, y = 35..59)
  px.rect(140, 35, 62, 25, "cream");
  px.hline(140, 201, 35, "woodDark"); // Roof soffit shadow
  px.hline(139, 202, 46, "wood"); // Second-floor gallery deck fascia
  px.hline(139, 202, 47, "cream");
  px.hline(140, 201, 48, "woodDark");

  // Veranda depth (warm timber wall behind columns)
  px.rect(142, 36, 58, 9, "sun");
  px.rect(142, 49, 58, 10, "sun");

  // 5 Caribbean upstairs shuttered windows + 5 downstairs windows/doors
  const bayXs = [144, 155, 168, 181, 192];
  for (let i = 0; i < bayXs.length; i++) {
    const bx = bayXs[i];
    const isCenter = i === 2;
    const bw = isCenter ? 6 : 5;
    // Upper window + shutter trim
    px.rect(bx - 1, 37, bw + 2, 7, "wood");
    px.rect(bx, 38, bw, 5, lit ? "paper" : "navy");
    if (lit) px.rect(bx, 39, bw, 3, "sun");
    // Lower window or double doors
    px.rect(bx - 1, 49, bw + 2, 9, "wood");
    px.rect(bx, 50, bw, 8, lit ? "sun" : "ink");
    if (lit && isCenter) px.rect(bx + 1, 51, bw - 2, 6, "paper");
  }
  // Upper & lower veranda posts & cream balusters
  for (let x = 141; x <= 201; x += 3) {
    px.vline(x, 42, 45, "cream"); // Upper railing spindles
    px.set(x, 43, "woodLight");
    px.vline(x, 55, 58, "cream"); // Lower railing spindles
  }
  px.hline(140, 201, 42, "paper");
  px.hline(140, 201, 55, "paper");
  for (let x = 140; x <= 202; x += 12) {
    px.vline(x, 36, 59, "paper"); // Veranda support columns
    px.vline(x + 1, 36, 59, "woodLight");
  }
  // Entry stone step
  px.rect(166, 58, 10, 2, "stoneHi");

  // 6. Landmark 3: Parque Vargas Royal Palms & Octagonal Kiosk (x = 209..268, y = 16..60)
  // Palm trunks + plinths
  px.vline(215, 23, 59, "stoneHi");
  px.vline(216, 24, 59, "greenDark");
  for (let y = 26; y < 58; y += 3) px.set(215, y, "woodLight");
  px.vline(263, 24, 59, "stoneHi");
  px.vline(264, 25, 59, "greenDark");
  for (let y = 27; y < 58; y += 3) px.set(263, y, "woodLight");

  // Kiosco del Parque Vargas (center x = 239)
  // Finial spire
  px.vline(239, 29, 31, "cream");
  px.set(239, 29, lit ? "sun" : "coral");
  // Octagonal terracotta cupola roof (y = 32..41)
  for (let row = 0; row < 10; row++) {
    const y = 32 + row;
    const half = row < 3 ? row + 2 : Math.round(3 + (row - 2) * 1.85);
    px.hline(239 - half, 239 + half, y, row % 2 === 0 ? "coral" : "coralDark");
    px.set(239 - half, y, "woodDark");
    px.set(239 + half, y, "woodDark");
    // Center roof ridge highlight
    if (row > 2) {
      px.set(239 - Math.round(half * 0.45), y, "mango");
      px.set(239 + Math.round(half * 0.45), y, "coralDark");
    }
  }
  // Scalloped cream eave cornice & fretwork
  px.hline(222, 256, 41, "cream");
  for (let x = 223; x <= 255; x += 2) px.set(x, 42, "cream");
  // Open bandstand columns & warm interior
  px.rect(225, 43, 28, 8, lit ? "sun" : "navy");
  if (lit) {
    px.rect(229, 44, 20, 6, "cream");
    px.hline(233, 245, 44, "paper");
  }
  for (const cx of [224, 231, 239, 247, 254]) {
    px.vline(cx, 42, 53, "paper");
  }
  // White octagonal railing & base plinth
  px.hline(224, 254, 49, "cream");
  for (let x = 225; x <= 253; x += 2) px.vline(x, 50, 52, "cream");
  px.rect(224, 53, 30, 7, "stoneHi");
  px.rect(226, 54, 26, 5, "cream");
  px.rect(235, 55, 8, 5, "stone");
  px.hline(234, 244, 59, "stoneHi");

  // 7. Landmark 4: Timber Pier & Harbor Lamppost (x = 270..314, y = 50..78)
  // Weathered deck
  px.rect(270, 62, 43, 3, "wood");
  px.hline(270, 312, 62, "woodLight");
  px.hline(270, 312, 64, "ink");
  // Pilings sinking into Caribbean water
  for (const pxCol of [275, 285, 296, 307]) {
    px.vline(pxCol, 64, 77, "woodLight");
    px.vline(pxCol + 1, 64, 77, "ink");
    px.set(pxCol - 1, 77, "blue4");
    px.set(pxCol + 2, 77, "blue4");
  }
  // Crates & small harbor bollard / flag at pier root
  px.rect(277, 57, 7, 5, "woodLight");
  px.hline(277, 283, 57, lit ? "cream" : "blue3");
  px.rect(285, 58, 6, 4, lit ? "mango" : "blue5");
  px.vline(273, 53, 61, "woodLight");
  px.hline(274, 276, 53, "coral");
  px.hline(274, 275, 54, "coralDark");
  // Classic iron lamppost at pier tip (x = 309)
  px.vline(309, 50, 61, "ink");
  px.vline(308, 51, 61, "stoneHi");
  px.hline(305, 310, 50, "ink");
  px.rect(304, 51, 3, 2, lit ? "paper" : "blue4");
  if (lit) disc(px, 305, 52, 1.4, "sun", "cream", { r: 6, p: 0.48, c: "mango" });
  // Thin catenary wire along pier rail
  for (let x = 274; x <= 308; x++) {
    const t = (x - 274) / 34;
    const wy = Math.round(54 + Math.sin(t * Math.PI) * 4);
    px.set(x, wy, "navy");
  }

  // 8. Landmark 5: Isla Uvita & Faro de Limón (x = 318..364, y = 22..63)
  // Lush island landmass
  for (let x = 320; x <= 362; x++) {
    const u = (x - 341) / 21;
    const ridge = Math.round(62 - 12 * Math.max(0, 1 - u * u) - 1.4 * Math.sin(x * 0.45));
    for (let y = ridge; y <= 62; y++) {
      let c = "greenDark";
      if (y <= ridge + 2) c = (x + y) % 3 === 0 ? "blue5" : "green";
      else if (y >= 60) c = "navy";
      px.set(x, y, c);
    }
  }
  // White surf foam at island waterline
  for (let x = 320; x <= 362; x += 2) {
    if (bayer(x, 63) < 0.72) px.set(x, 63, "blue3");
  }
  // Mini coconut palms on Isla Uvita edges
  for (const [pxX, dir] of [
    [325, -1],
    [357, 1],
  ]) {
    px.vline(pxX, 50, 58, "wood");
    px.set(pxX + dir, 51, "wood");
    const cx = pxX;
    const cy = 49;
    px.line(cx, cy, cx - 4, cy - 1, "blue5");
    px.set(cx - 5, cy + 1, "green");
    px.line(cx, cy, cx + 4, cy - 1, "blue5");
    px.set(cx + 5, cy + 1, "green");
    px.line(cx, cy - 1, cx + dir * 2, cy - 3, "blue4");
    px.set(cx, cy, "greenDark");
  }
  // Striped Isla Uvita Lighthouse (x = 337..343, y = 22..51)
  // Base foundation
  px.rect(335, 48, 10, 4, "stoneHi");
  px.hline(335, 344, 48, "paper");
  // Red & white striped tower (y = 32..47)
  for (let y = 32; y < 48; y++) {
    const half = y > 41 ? 3 : 2;
    const isCoral = Math.floor((y - 32) / 3) % 2 === 1;
    px.hline(340 - half, 340 + half, y, isCoral ? "coralDark" : "blue2");
    px.hline(340 - half, 340 + half - 1, y, isCoral ? "coral" : "paper");
  }
  // Gallery balcony + lantern room + cupola dome
  px.hline(336, 344, 31, "ink");
  px.hline(337, 343, 30, "stoneHi");
  px.rect(338, 26, 4, 4, "paper");
  px.rect(339, 27, 2, 2, "sun");
  px.hline(337, 343, 25, "coralDark");
  px.hline(338, 342, 24, "coral");
  px.vline(340, 21, 23, "cream");

  if (includeDynamic) {
    drawPalmCrown(px, 215, 22, 0);
    drawPalmCrown(px, 263, 23, 0);
    drawLighthouseBeam(px, 340, 28, 0.3, false);
    drawGarlandAndWaterLights(px, { lit, phase: 0 });
    drawSailboat(px, 418, HORIZON_Y + 7);
    drawLancha(px, 32, HORIZON_Y + 9, 1);
    drawPelican(px, 370, 22, 0);
    drawPelican(px, 381, 26, 1);
  }
}

export function paintWideBackdrop(ctx, canvasW, { lit = false } = {}) {
  const worldX = Math.max(0, Math.floor((canvasW - JETTY_W) / 2));
  paintAtmosphereAndSea(createCanvasPainter(ctx, 0, canvasW, JETTY_H), canvasW, {
    lit,
    moonX: worldX + 396,
  });
  ctx.save();
  ctx.translate(worldX, 0);
  paintLimonBackdrop(createCanvasPainter(ctx, -worldX, canvasW - worldX, JETTY_H), {
    lit,
    includeDynamic: false,
    skipSkySea: true,
    rightExtendTo: canvasW - worldX,
  });
  ctx.restore();
}

export function drawCraneRig(px, { craneT = 0, lit = false } = {}) {
  // Trolley oscillates smoothly between sea overhang x=58 and apron x=82
  const cycle = Math.sin(craneT);
  const trolleyX = Math.round(67 + cycle * 9);
  const drop = Math.round(8 + (1 - Math.cos(craneT)) * 4.5);
  px.rect(trolleyX - 2, 25, 5, 2, "ink");
  px.rect(trolleyX - 2, 27, 5, 3, "sun"); // Operator cab
  px.set(trolleyX, 28, lit ? "paper" : "navy");
  // Hoist cables + spreader bar + suspended coral container
  const boxY = 27 + drop;
  px.vline(trolleyX - 1, 30, boxY, "blue2");
  px.vline(trolleyX + 1, 30, boxY, "blue2");
  px.hline(trolleyX - 5, trolleyX + 5, boxY, "ink");
  px.rect(trolleyX - 5, boxY + 1, 11, 5, "coral");
  px.hline(trolleyX - 5, trolleyX + 5, boxY + 1, "mango");
  px.hline(trolleyX - 5, trolleyX + 5, boxY + 5, "coralDark");
  px.vline(trolleyX - 2, boxY + 2, boxY + 4, "coralDark");
  px.vline(trolleyX + 2, boxY + 2, boxY + 4, "coralDark");
}

export function drawPalmCrown(px, cx, cy, sway = 0) {
  const s = Math.round(sway);
  const fronds = [
    [-1, -2, -7 + s, -3, -11 + s, 1],
    [-1, -1, -6 + s, 0, -10 + s, 4],
    [0, -2, -3 + s, -5, -6 + s, -5],
    [1, -2, 7 + s, -3, 11 + s, 1],
    [1, -1, 6 + s, 0, 10 + s, 4],
    [0, -2, 3 + s, -5, 6 + s, -5],
  ];
  for (const [, y0, mx, my, ex, ey] of fronds) {
    px.line(cx, cy + y0, cx + mx, cy + my, "blue5");
    px.line(cx + mx, cy + my, cx + ex, cy + ey, "green");
    px.set(cx + mx, cy + my + 1, "greenDark");
    px.set(cx + ex, cy + ey + 1, "greenDark");
  }
  px.rect(cx - 1, cy - 2, 3, 2, "blue4");
  px.set(cx, cy, "mango");
}

export function drawLighthouseBeam(px, ox, oy, angle, flash = false) {
  const dir = Math.cos(angle);
  const length = flash ? 62 : 48;
  const side = dir >= 0 ? 1 : -1;
  const strength = 0.35 + 0.65 * Math.abs(dir);
  const slope = -0.08 + Math.sin(angle) * 0.06;
  for (let i = 4; i < length; i++) {
    const x = Math.round(ox + side * i);
    const cy = oy + i * slope;
    const half = 1.1 + (i / length) * (flash ? 5.2 : 4.0);
    for (let dy = -Math.ceil(half); dy <= Math.ceil(half); dy++) {
      const y = Math.round(cy + dy);
      if (y < 6 || y >= HORIZON_Y - 1) continue;
      const dist = Math.abs(dy) / half;
      const fade = 1 - i / length;
      if (dist < 0.35 && fade > 0.32) {
        px.set(x, y, i < 18 ? "paper" : "cream");
        continue;
      }
      const p = (1 - dist * dist) * fade * strength * (flash ? 0.9 : 0.72);
      if (bayer(x, y) < p) {
        px.set(x, y, dist < 0.55 ? "cream" : "sun");
      }
    }
  }
  // Crisp center lantern core
  px.rect(ox - 1, oy - 1, 2, 2, "paper");
}

export function drawGarlandAndWaterLights(px, { lit = false, phase = 0 } = {}) {
  const cols = ["sun", "cream", "coral", "mango", "sun", "blue2"];
  // Pier garland bulbs
  for (let idx = 0, x = 274; x <= 308; x += 4, idx++) {
    const t = (x - 274) / 34;
    const by = Math.round(54 + Math.sin(t * Math.PI) * 4);
    if (!lit) {
      px.set(x, by, "blue5");
      continue;
    }
    const c = cols[(idx + Math.floor(phase)) % cols.length];
    px.rect(x, by, 2, 2, c);
    px.set(x, by, "paper");
    if (idx % 2 === 0) {
      const ry = by + 13 + (idx % 3) + (Math.floor(phase + idx) % 2);
      px.hline(x, x + 1, ry, c);
    }
  }
  if (!lit) return;

  // Black Star Line window reflection shimmer columns in water (irregular organic widths)
  const pInt = Math.floor(phase);
  for (let idx = 0, wx = 146; wx <= 194; wx += 12, idx++) {
    for (let step = 0; step < 5; step++) {
      const ry = HORIZON_Y + 4 + step * 3 + ((pInt + idx + step) % 2);
      const jitter = ((idx * 3 + step * 5 + pInt) % 3) - 1;
      const w = step < 2 ? 2 + ((idx + step) % 2) : 1 + ((step + pInt) % 2);
      if (bayer(wx + step, ry) < 0.78 - step * 0.1) {
        px.hline(wx + jitter, wx + jitter + w, ry, step < 2 ? "sun" : "mango");
      }
    }
  }
  // Kiosco reflection & warm floating harbor lanterns
  for (let step = 0; step < 4; step++) {
    const rx = 236 + ((step * 2 + pInt) % 4) - 1;
    px.hline(rx, rx + (step < 2 ? 4 : 2), HORIZON_Y + 5 + step * 3, step === 0 ? "cream" : "sun");
  }
  // Twinkling pier lanterns & harbor buoys
  for (const [lx, ly, col] of [
    [54, 78, "sun"],
    [258, 76, "cream"],
    [320, 74, "mango"],
    [442, 76, "coral"],
  ]) {
    const bob = (pInt + lx) % 2;
    px.rect(lx, ly + bob, 2, 2, col);
    px.set(lx, ly + bob, "paper");
    px.set(lx, ly + bob + 3, col);
  }
}

export function drawSailboat(px, x, waterY) {
  const bx = Math.round(x);
  const by = Math.round(waterY);
  px.hline(bx, bx + 15, by, "blue4");
  px.hline(bx + 1, bx + 14, by + 1, "navy");
  px.hline(bx + 2, bx + 12, by + 2, "ink");
  // Mast
  const mx = bx + 8;
  px.vline(mx, by - 17, by - 1, "woodLight");
  // Mainsail
  for (let yy = 0; yy < 14; yy++) {
    const w = Math.max(1, Math.round(8 * ((yy + 1) / 14) ** 0.9));
    px.hline(mx + 1, mx + w, by - 16 + yy, "cream");
    if (w > 2) px.set(mx + w, by - 16 + yy, "blue2");
  }
  // Jib
  for (let yy = 0; yy < 10; yy++) {
    const w = Math.max(1, Math.round(4.5 * ((yy + 1) / 10)));
    px.hline(mx - w, mx - 1, by - 12 + yy, "blue2");
  }
  // Pennant
  px.hline(mx + 1, mx + 3, by - 17, "coral");
  // Waterline reflection
  px.hline(bx + 3, bx + 12, by + 4, "blue4");
  px.hline(bx + 5, bx + 10, by + 6, "blue6");
}

export function drawLancha(px, x, waterY, dir = 1, wake = false) {
  const bx = Math.round(x);
  const by = Math.round(waterY);
  // Hull
  px.hline(bx + 1, bx + 13, by, "blue3");
  px.hline(bx, bx + 14, by + 1, "coral");
  px.hline(bx + 1, bx + 13, by + 2, "navy");
  // Bow point
  if (dir >= 0) px.vline(bx + 14, by - 1, by + 1, "blue3");
  else px.vline(bx, by - 1, by + 1, "blue3");
  // Cabin / canopy roof
  px.vline(bx + 4, by - 5, by - 1, "woodLight");
  px.vline(bx + 10, by - 5, by - 1, "woodLight");
  px.rect(bx + 3, by - 6, 9, 2, "cream");
  px.hline(bx + 3, bx + 11, by - 5, "blue3");
  px.set(dir >= 0 ? bx + 11 : bx + 3, by - 6, "coral");
  // Stern wake foam when moving
  if (wake) {
    const tail = dir >= 0 ? bx - 2 : bx + 16;
    const step = dir >= 0 ? -1 : 1;
    px.hline(tail, tail + step * 3, by + 1, "cream");
    px.hline(tail + step * 4, tail + step * 8, by + 2, "blue3");
  }
  px.hline(bx + 2, bx + 11, by + 4, "blue5");
}

export function drawPelican(px, x, y, frame = 0) {
  const bx = Math.round(x);
  const by = Math.round(y);
  if (frame % 2 === 0) {
    px.set(bx - 2, by - 1, "blue2");
    px.set(bx - 1, by, "cream");
    px.set(bx, by, "paper");
    px.set(bx + 1, by, "cream");
    px.set(bx + 2, by - 1, "blue2");
  } else {
    px.set(bx - 2, by + 1, "blue3");
    px.set(bx - 1, by, "cream");
    px.set(bx, by - 1, "paper");
    px.set(bx + 1, by, "cream");
    px.set(bx + 2, by + 1, "blue3");
  }
}

export function drawHoverBrackets(px, box) {
  const { x, y, w, h } = box;
  const x1 = x + w - 1;
  const y1 = y + h - 1;
  // Top-left L
  px.hline(x, x + 3, y, "sun");
  px.vline(x, y, y + 3, "sun");
  // Top-right L
  px.hline(x1 - 3, x1, y, "sun");
  px.vline(x1, y, y + 3, "sun");
  // Bottom-left L
  px.hline(x, x + 3, y1, "sun");
  px.vline(x, y1 - 3, y1, "sun");
  // Bottom-right L
  px.hline(x1 - 3, x1, y1, "sun");
  px.vline(x1, y1 - 3, y1, "sun");
}
