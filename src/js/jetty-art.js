// Shared 640x128 Puerto Limón & Puerto Viejo waterfront scene constants,
// landmark hitboxes, ultrawide wing extension, and Kontra.js pixel sprites.

export const JETTY_W = 640;
export const JETTY_H = 128;
export const HORIZON_Y = 88;

export const PAL = {
  ocean: "#164A2B",
  tide: "#103A22",
  navy: "#0A2817",
  ink: "#08130D",
  blue5: "#3B8354",
  blue4: "#63A678",
  blue3: "#9CC7A8",
  blue2: "#D2E6D5",
  paper: "#FEFEFA",
  cream: "#FFF6DE",
  sun: "#FFE6A0",
  mango: "#F3AE4B",
  coral: "#DF753E",
  coralDark: "#B3522D",
  woodLight: "#85532E",
  teal: "#3C8872",
  tealHi: "#5BA68F",
};

export const LANDMARKS = [
  {
    id: "correos",
    x: 88,
    y: 30,
    w: 112,
    h: 82,
    es: "Edificio de Correos de Limón",
    en: "Limón Historic Post Office",
  },
  {
    id: "kiosco",
    x: 204,
    y: 16,
    w: 90,
    h: 94,
    es: "Kiosco del Parque Vargas",
    en: "Parque Vargas Kiosk",
  },
  {
    id: "muelle",
    x: 296,
    y: 44,
    w: 118,
    h: 68,
    es: "Muelle y Catedral de Limón",
    en: "Limón Pier & Cathedral",
  },
  {
    id: "uvita",
    x: 416,
    y: 60,
    w: 64,
    h: 34,
    es: "Isla Uvita (Quiribrí)",
    en: "Isla Uvita (Quiribrí)",
  },
  {
    id: "puertoviejo",
    x: 482,
    y: 64,
    w: 102,
    h: 58,
    es: "Puerto Viejo y la barcaza",
    en: "Puerto Viejo & the barge",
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
  };
}

// Builds a cached canvasW x 128 buffer extending open-bay strips from the photo-derived panorama
// cleanly across ultrawide screens (> 1440px) with zero visible seam.
export function buildWideBackdrop(canvasW, img) {
  const c = document.createElement("canvas");
  c.width = canvasW;
  c.height = JETTY_H;
  const cx = c.getContext("2d");
  if (!cx || !img) return c;
  cx.imageSmoothingEnabled = false;

  const worldX = Math.max(0, Math.floor((canvasW - JETTY_W) / 2));
  if (worldX > 0) {
    // Extend left and right wings with ping-pong mirrored open-bay tiles for zero seam
    const leftBand = 48;
    for (let step = 0, x = worldX - leftBand; x > -leftBand; step++, x -= leftBand) {
      cx.save();
      if (step % 2 === 0) {
        cx.translate(x + leftBand, 0);
        cx.scale(-1, 1);
        cx.drawImage(img, 0, 0, leftBand, JETTY_H, 0, 0, leftBand, JETTY_H);
      } else {
        cx.drawImage(img, 0, 0, leftBand, JETTY_H, x, 0, leftBand, JETTY_H);
      }
      cx.restore();
    }
    const rightStart = JETTY_W - 48;
    const rightBand = 48;
    for (let step = 0, x = worldX + JETTY_W; x < canvasW; step++, x += rightBand) {
      cx.save();
      if (step % 2 === 0) {
        cx.translate(x + rightBand, 0);
        cx.scale(-1, 1);
        cx.drawImage(img, rightStart, 0, rightBand, JETTY_H, 0, 0, rightBand, JETTY_H);
      } else {
        cx.drawImage(img, rightStart, 0, rightBand, JETTY_H, x, 0, rightBand, JETTY_H);
      }
      cx.restore();
    }
  }
  cx.drawImage(img, worldX, 0);
  return c;
}

export function drawLancha(px, x, waterY, dir = 1, wake = false) {
  const bx = Math.round(x);
  const by = Math.round(waterY);
  // Wooden Caribbean coastal panga
  px.hline(bx + 1, bx + 15, by, "blue2");
  px.hline(bx, bx + 16, by + 1, "coral");
  px.hline(bx + 1, bx + 15, by + 2, "coralDark");
  px.hline(bx + 2, bx + 14, by + 3, "navy");
  if (dir >= 0) px.vline(bx + 16, by - 1, by + 1, "paper");
  else px.vline(bx, by - 1, by + 1, "paper");
  // Sun canopy over midship
  px.vline(bx + 5, by - 5, by - 1, "woodLight");
  px.vline(bx + 11, by - 5, by - 1, "woodLight");
  px.rect(bx + 4, by - 6, 9, 2, "cream");
  px.hline(bx + 4, bx + 12, by - 5, "blue3");
  px.set(dir >= 0 ? bx + 12 : bx + 4, by - 6, "mango");
  // Stern wake foam when navigating
  if (wake) {
    const tail = dir >= 0 ? bx - 2 : bx + 18;
    const step = dir >= 0 ? -1 : 1;
    px.hline(tail, tail + step * 4, by + 1, "cream");
    px.hline(tail + step * 5, tail + step * 10, by + 2, "tealHi");
  }
  // Subtle hull shadow on water
  px.hline(bx + 3, bx + 13, by + 4, "tide");
}

export function drawPelican(px, x, y, frame = 0) {
  const bx = Math.round(x);
  const by = Math.round(y);
  if (frame % 2 === 0) {
    px.set(bx - 3, by - 1, "blue2");
    px.set(bx - 2, by - 1, "paper");
    px.hline(bx - 1, bx + 1, by, "cream");
    px.set(bx + 2, by - 1, "paper");
    px.set(bx + 3, by - 1, "blue2");
  } else {
    px.set(bx - 3, by + 1, "blue3");
    px.set(bx - 2, by, "paper");
    px.set(bx, by - 1, "cream");
    px.set(bx + 2, by, "paper");
    px.set(bx + 3, by + 1, "blue3");
  }
}

export function drawHoverBrackets(px, box) {
  const { x, y, w, h } = box;
  const x1 = x + w - 1;
  const y1 = y + h - 1;
  const arm = 5;
  px.hline(x, x + arm, y, "sun");
  px.vline(x, y, y + arm, "sun");
  px.hline(x1 - arm, x1, y, "sun");
  px.vline(x1, y, y + arm, "sun");
  px.hline(x, x + arm, y1, "sun");
  px.vline(x, y1 - arm, y1, "sun");
  px.hline(x1 - arm, x1, y1, "sun");
  px.vline(x1, y1 - arm, y1, "sun");
}
