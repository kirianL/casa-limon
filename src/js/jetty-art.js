// Shared 1152x144 Puerto Limón to Manzanillo coastal panorama constants,
// 12-landmark hitboxes, 4 coastal zones, ultrawide wings, and Kontra.js pixel sprites.

export const JETTY_W = 1152;
export const JETTY_H = 144;
export const HORIZON_Y = 106;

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
    id: "isla_uvita",
    x: 6,
    y: 78,
    w: 80,
    h: 32,
    action: "pelicans",
    es: "1/12 Isla Uvita (Quiribrí) - Limón Centro",
    en: "1/12 Isla Uvita (Quiribrí) - Limón Centro",
  },
  {
    id: "playa_bonita",
    x: 92,
    y: 60,
    w: 66,
    h: 48,
    action: "launch",
    es: "2/12 Playa Bonita - Entrada norte",
    en: "2/12 Playa Bonita - North bay",
  },
  {
    id: "muelle_limon",
    x: 160,
    y: 66,
    w: 102,
    h: 42,
    action: "lights",
    es: "3/12 Muelle Alemán - Puerto Limón",
    en: "3/12 Historic Cruise Pier - Puerto Limón",
  },
  {
    id: "parque_vargas",
    x: 266,
    y: 34,
    w: 118,
    h: 74,
    action: "lights",
    es: "4/12 Quiosco del Parque Vargas y Tajamar",
    en: "4/12 Parque Vargas Kiosk & Tajamar",
  },
  {
    id: "edificio_correos",
    x: 388,
    y: 34,
    w: 94,
    h: 72,
    action: "lights",
    es: "5/12 Edificio de Correos de Limón",
    en: "5/12 Limón Historic Post Office",
  },
  {
    id: "black_star_line",
    x: 484,
    y: 36,
    w: 96,
    h: 70,
    action: "lights",
    es: "6/12 Edificio Black Star Line - Limón Centro",
    en: "6/12 Black Star Line Building - Limón Centro",
  },
  {
    id: "estadio_juan_goban",
    x: 582,
    y: 8,
    w: 92,
    h: 98,
    action: "lights",
    es: "7/12 Estadio Juan Gobán Quirós",
    en: "7/12 Estadio Juan Gobán Quirós",
  },
  {
    id: "pollos_cyros_roosevelt",
    x: 676,
    y: 50,
    w: 68,
    h: 56,
    action: "lights",
    es: "8/12 Pollos Cyro's - Barrio Roosevelt",
    en: "8/12 Pollos Cyro's - Barrio Roosevelt",
  },
  {
    id: "parque_nacional_cahuita",
    x: 746,
    y: 28,
    w: 116,
    h: 80,
    action: "launch",
    es: "9/12 Parque Nacional Cahuita",
    en: "9/12 Cahuita National Park",
  },
  {
    id: "rotulo_wolaba",
    x: 864,
    y: 40,
    w: 96,
    h: 66,
    action: "lights",
    es: "10/12 Rótulo Welcome to WOLABA - Puerto Viejo",
    en: "10/12 Welcome to WOLABA Sign - Puerto Viejo",
  },
  {
    id: "puerto_viejo_costa",
    x: 962,
    y: 42,
    w: 96,
    h: 82,
    action: "launch",
    es: "11/12 Costa y barcaza de Puerto Viejo",
    en: "11/12 Puerto Viejo Coast & Sunken Barge",
  },
  {
    id: "punta_uva_y_manzanillo",
    x: 1060,
    y: 34,
    w: 88,
    h: 76,
    action: "pelicans",
    es: "12/12 Punta Uva, Manzanillo y barco Yicel",
    en: "12/12 Punta Uva, Manzanillo & Yicel Wreck",
  },
];

export const COAST_ZONES = [
  {
    id: "norte",
    centerX: 205,
    landmarkId: "parque_vargas",
    es: "Limón Norte - Isla Uvita, Playa Bonita, Muelle y Parque Vargas",
    en: "North Limón - Isla Uvita, Playa Bonita, Pier & Parque Vargas",
  },
  {
    id: "centro",
    centerX: 576,
    landmarkId: "pollos_cyros_roosevelt",
    es: "Limón Centro - Correos, Black Star Line, Juan Gobán y Pollos Cyro's",
    en: "Limón Centro - Post Office, Black Star Line, Stadium & Pollos Cyro's",
  },
  {
    id: "cahuita",
    centerX: 865,
    landmarkId: "rotulo_wolaba",
    es: "Cahuita y Puerto Viejo - Parque Nacional y rótulo WOLABA",
    en: "Cahuita & Puerto Viejo - National Park & WOLABA Sign",
  },
  {
    id: "sur",
    centerX: 1045,
    landmarkId: "punta_uva_y_manzanillo",
    es: "Caribe Sur - Costa de Puerto Viejo, Punta Uva, Manzanillo y Yicel",
    en: "South Caribbean - Puerto Viejo Coast, Punta Uva, Manzanillo & Yicel",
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

// Builds a cached canvasW x 144 buffer extending open Caribbean sea & flat emerald sky cleanly
// across ultrawide screens (where canvasW > 1152) with zero tiled islands or shore repetition.
export function buildWideBackdrop(canvasW, img) {
  const c = document.createElement("canvas");
  c.width = canvasW;
  c.height = JETTY_H;
  const cx = c.getContext("2d");
  if (!cx || !img) return c;
  cx.imageSmoothingEnabled = false;

  const worldX = Math.max(0, Math.floor((canvasW - JETTY_W) / 2));
  if (worldX > 0) {
    // Open sky matching exact #164A2B (top fades transparently like the main sprite)
    cx.fillStyle = PAL.ocean;
    cx.fillRect(0, 5, canvasW, 91);

    // Serene continuous Caribbean deep water gradient across entire ultrawide wing width
    const mixHex = (a, b, t) => {
      const u = Math.max(0, Math.min(1, t));
      const pa = parseInt(a.slice(1), 16);
      const pb = parseInt(b.slice(1), 16);
      const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * u);
      const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * u);
      const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * u);
      return `rgb(${r},${g},${bl})`;
    };

    for (let y = 96; y < JETTY_H; y++) {
      if (y < 103) cx.fillStyle = mixHex("#1A5346", "#134234", (y - 96) / 7);
      else if (y < 115) cx.fillStyle = mixHex("#134234", "#103A22", (y - 103) / 12);
      else cx.fillStyle = mixHex("#103A22", "#0A2817", (y - 115) / 29);
      cx.fillRect(0, y, canvasW, 1);
    }

    // Subtle non-repeating horizontal sea wavelets outside the core coastline
    const paintWingWavelets = (xStart, xEnd) => {
      for (let y = 99; y < JETTY_H - 4; y += 2) {
        for (let x = xStart; x < xEnd; x += 3) {
          const v = Math.sin(x * 0.17 + y * 1.9) * Math.cos(x * 0.05 - y * 0.7);
          if (v > 0.62) {
            cx.fillStyle = "#286C5B";
            cx.fillRect(x, y, 4, 1);
          } else if (v < -0.66) {
            cx.fillStyle = "#08130D";
            cx.fillRect(x, y, 3, 1);
          }
        }
      }
    };
    paintWingWavelets(0, worldX);
    paintWingWavelets(worldX + JETTY_W, canvasW);
  }
  cx.drawImage(img, worldX, 0);
  return c;
}

export function drawLancha(px, x, waterY, dir = 1, wake = false) {
  const bx = Math.round(x);
  const by = Math.round(waterY);
  px.hline(bx + 1, bx + 15, by, "blue2");
  px.hline(bx, bx + 16, by + 1, "coral");
  px.hline(bx + 1, bx + 15, by + 2, "coralDark");
  px.hline(bx + 2, bx + 14, by + 3, "navy");
  if (dir >= 0) px.vline(bx + 16, by - 1, by + 1, "paper");
  else px.vline(bx, by - 1, by + 1, "paper");
  px.vline(bx + 5, by - 5, by - 1, "woodLight");
  px.vline(bx + 11, by - 5, by - 1, "woodLight");
  px.rect(bx + 4, by - 6, 9, 2, "cream");
  px.hline(bx + 4, bx + 12, by - 5, "blue3");
  px.set(dir >= 0 ? bx + 12 : bx + 4, by - 6, "mango");
  if (wake) {
    const tail = dir >= 0 ? bx - 2 : bx + 18;
    const step = dir >= 0 ? -1 : 1;
    px.hline(tail, tail + step * 4, by + 1, "cream");
    px.hline(tail + step * 5, tail + step * 10, by + 2, "tealHi");
  }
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
