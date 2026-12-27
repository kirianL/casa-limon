import { init, Sprite, GameLoop } from "kontra";
import { $, $$ } from "./helpers.js";
import { t } from "./i18n.js";
import { loadImage } from "./media.js";
import { loadBrowserWasmKernels } from "./wasm-kernels.js";
import {
  JETTY_W,
  JETTY_H,
  SKY_PAD,
  SCENE_H,
  HORIZON_Y,
  LANDMARKS,
  COAST_ZONES,
  PAL,
  createCanvasPainter,
  buildWideBackdrop,
  drawCelestialBody,
  drawLancha,
  drawPelican,
  drawHoverBrackets,
} from "./jetty-art.js";

const DUSK_URL = "/assets/art/jetty.png";
const LIT_URL = "/assets/art/jetty-lit.png";
const SCENE_URL = "/assets/art/scene/scene.json";
const LANDMARKS_BY_ID = new Map(LANDMARKS.map((lm) => [lm.id, lm]));

function hitLandmark(vx, vy) {
  for (const lm of LANDMARKS) {
    if (vx >= lm.x && vx <= lm.x + lm.w && vy >= lm.y && vy <= lm.y + lm.h) {
      return lm;
    }
  }
  return null;
}

export function initJetty() {
  const scene = $(".a-jetty.a-flot");
  const canvasEl = $(".jetty-canvas", scene);
  if (!scene || !canvasEl) return;

  const shell = scene.closest(".jetty-shell") || scene;
  const captionEl = $("[data-jetty-caption]", shell);
  const lightsBtn = $('[data-jetty-toggle="lights"]', shell);
  const tourBtn = $('[data-jetty-toggle="tour"]', shell);
  const prevBtn = $('[data-jetty-pan="prev"]', shell);
  const nextBtn = $('[data-jetty-pan="next"]', shell);
  const toggleButtons = $$("[data-jetty-toggle]", shell);
  const panButtons = $$("[data-jetty-pan]", shell);

  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  const { canvas, context } = init(canvasEl);
  context.imageSmoothingEnabled = false;

  const state = {
    canvasW: JETTY_W,
    worldX: 0,
    lit: false,
    litMix: 0,
    tourActive: false,
    tourDir: -1, // -1 sweeps cameraPanX from +maxPan (left coast) toward -maxPan (right coast)
    pelicansBoost: false,
    zoneIndex: 0,
    hoveredId: null,
    selectedId: null,
    duskImg: null,
    litImg: null,
    offBackdrop: null,
    litBackdrop: null,
    starT: 0,
    fireflyT: 0,
    waveT: 0,
    pelicanPass: 0,
    cameraPanX: 0,
    targetPanX: 0,
    panInitialized: false,
    ripples: [],
    lanchaTargetX: null,
    lanchaDir: -1,
    suppressNextClick: false,
    sceneParts: [],
    bounds: { scale: 1, offsetX: 0, offsetY: 0, maxPan: 0, ready: false },
  };

  let painter = createCanvasPainter(context, 0, JETTY_W, JETTY_H);

  const defaultCaption = t(
    "Limón Centro a Manzanillo - arrastra o toca un punto",
    "Limón Centro to Manzanillo - drag or tap a landmark"
  );

  const setCaption = (msg) => {
    if (captionEl && captionEl.textContent !== msg) {
      captionEl.textContent = msg;
    }
  };

  const syncButtons = () => {
    lightsBtn?.setAttribute("aria-pressed", String(state.lit));
    tourBtn?.setAttribute("aria-pressed", String(state.tourActive));
    scene.classList.toggle("is-on", state.lit);
    document.documentElement.classList.toggle("is-jetty-lit", state.lit);
  };

  const updatePanBounds = (rect = canvas.getBoundingClientRect()) => {
    if (!rect.width || !rect.height) {
      state.bounds = { scale: 1, offsetX: 0, offsetY: 0, maxPan: 0, ready: false };
      return state.bounds;
    }
    const scale = Math.max(rect.width / state.canvasW, rect.height / SCENE_H);
    const offsetX = (rect.width - state.canvasW * scale) * 0.5;
    const offsetY = rect.height - SCENE_H * scale;
    const visibleW = rect.width / scale;
    const maxPan = Math.max(0, (JETTY_W - visibleW) * 0.5);
    state.bounds = { scale, offsetX, offsetY, maxPan, ready: true };
    return state.bounds;
  };

  const getPanBounds = () => state.bounds;

  const clampPan = (val) => {
    const { maxPan } = getPanBounds();
    return Math.max(-maxPan, Math.min(maxPan, val));
  };

  const syncZoneIndexFromPan = (pan) => {
    const viewCenterX = JETTY_W * 0.5 - pan;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < COAST_ZONES.length; i++) {
      const d = Math.abs(COAST_ZONES[i].centerX - viewCenterX);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    state.zoneIndex = bestIdx;
  };

  const panToX = (targetCenterX, snapNow = false) => {
    const { maxPan } = getPanBounds();
    if (maxPan < 4) {
      state.targetPanX = 0;
      if (snapNow || reducedQuery.matches) state.cameraPanX = 0;
      return;
    }
    const desired = clampPan(Math.round(JETTY_W * 0.5 - targetCenterX));
    state.targetPanX = desired;
    syncZoneIndexFromPan(desired);
    if (snapNow || reducedQuery.matches) {
      state.cameraPanX = desired;
    }
  };

  const stars = [
    { x: 52, y: -26, phase: 0.2 },
    { x: 162, y: -18, phase: 1.7 },
    { x: 288, y: -28, phase: 2.9 },
    { x: 432, y: -22, phase: 0.8 },
    { x: 544, y: -30, phase: 3.4 },
    { x: 702, y: -16, phase: 2.1 },
    { x: 938, y: -26, phase: 1.1 },
    { x: 1094, y: -20, phase: 2.6 },
    { x: 120, y: 12, phase: 4.0 },
    { x: 968, y: 14, phase: 0.5 },
  ];

  const fireflies = [
    { bx: 284, by: 56, phase: 0.4, speed: 1.3 },
    { bx: 356, by: 48, phase: 1.8, speed: 1.1 },
    { bx: 788, by: 54, phase: 2.7, speed: 1.4 },
    { bx: 842, by: 68, phase: 3.9, speed: 1.2 },
    { bx: 1008, by: 60, phase: 5.1, speed: 1.5 },
    { bx: 1102, by: 58, phase: 2.2, speed: 1.3 },
  ];

  // Kontra Sprites (all x: 0, y: 0 so Kontra GameObject.render never double-translates)
  const starsSprite = Sprite({
    x: 0,
    y: 0,
    context,
    update(dt) {
      state.starT += dt * 1.4;
    },
    render() {
      if (!state.lit) return;
      for (const s of stars) {
        if (Math.sin(state.starT + s.phase) > 0.35) {
          painter.set(s.x, s.y, "blue2");
        }
      }
    },
  });

  const firefliesSprite = Sprite({
    x: 0,
    y: 0,
    context,
    update(dt) {
      state.fireflyT += dt * 2.1;
    },
    render() {
      if (!state.lit) return;
      for (const ff of fireflies) {
        const fx = Math.round(ff.bx + Math.sin(state.fireflyT * ff.speed * 0.4 + ff.phase) * 4);
        const fy = Math.round(ff.by + Math.cos(state.fireflyT * ff.speed * 0.5 + ff.phase) * 3);
        const bright = Math.sin(state.fireflyT * ff.speed + ff.phase) > 0;
        painter.set(fx, fy, bright ? "cream" : "sun");
      }
    },
  });

  const wavesSprite = Sprite({
    x: 0,
    y: 0,
    context,
    update(dt) {
      state.waveT += dt * 1.9;
      for (let i = state.ripples.length - 1; i >= 0; i--) {
        state.ripples[i].age += dt;
        if (state.ripples[i].age >= 1.15) state.ripples.splice(i, 1);
      }
    },
    render() {
      const step = Math.floor(state.waveT);
      const span = Math.max(JETTY_W, state.canvasW);
      const hiCol = state.lit ? "#4DB3C9" : "tealHi";
      const loCol = state.lit ? "#185E80" : "teal";
      for (let i = 0; i < 12; i++) {
        const sx = -state.worldX + ((step * 17 + i * 71) % Math.max(120, span - 14));
        const sy = HORIZON_Y + 5 + ((i * 7 + step) % 18);
        painter.hline(sx, sx + 2, sy, sy < 118 ? hiCol : loCol);
      }
      for (const r of state.ripples) {
        const rad = Math.round(2 + r.age * 13);
        const ry = Math.max(HORIZON_Y + 3, Math.round(r.y));
        const col = r.age < 0.55 ? "cream" : "blue3";
        painter.hline(r.x - rad, r.x - rad + 2, ry, col);
        painter.hline(r.x + rad - 2, r.x + rad, ry, col);
        if (rad > 5) {
          painter.hline(r.x - Math.round(rad * 0.5), r.x + Math.round(rad * 0.5), ry - 2, "tealHi");
          painter.hline(r.x - Math.round(rad * 0.5), r.x + Math.round(rad * 0.5), ry + 2, "tealHi");
        }
      }
    },
  });

  // Minimalist 1-3px living pixel micro-details anchored to exact coordinates of all 12 landmarks
  const microDetailsSprite = Sprite({
    x: 0,
    y: 0,
    t: 0,
    context,
    update(dt) {
      if (!reducedQuery.matches) {
        this.t += dt;
      }
    },
    render() {
      const t = this.t;
      const lit = state.lit;
      const pulse = Math.floor(t * 1.5);

      // 1) Isla Uvita: reef foam breath + lone gliding frigatebird
      const uvitaPhase = Math.floor(t * 0.8) % 3;
      painter.hline(26 + uvitaPhase * 11, 27 + uvitaPhase * 11, 101, uvitaPhase === 1 ? "surfHi" : "tealHi");
      const birdX = 14 + Math.floor((t * 3.5) % 62);
      const wingUp = Math.floor(t * 1.8) % 2 === 0;
      painter.set(birdX, 66, "creamWall");
      painter.set(birdX - 1, wingUp ? 65 : 67, "stoneHi");
      painter.set(birdX + 1, wingUp ? 65 : 67, "stoneHi");

      // 2) Playa Bonita: gentle surf roll toward volcanic rocks + offshore mooring buoy
      const bonitaPhase = (t * 0.55) % 1;
      const waveX = Math.round(138 - bonitaPhase * 14);
      painter.hline(waveX, waveX + 2, 103, bonitaPhase < 0.5 ? "surfHi" : "foam");
      const buoyY = 109 + (Math.sin(t * 2.1) > 0.3 ? 1 : 0);
      painter.set(103, buoyY, "coral");
      if (lit && Math.sin(t * 2.4) > 0) painter.set(103, buoyY - 1, "sun");

      // 3) Muelle Aleman: maritime red mast beacon, rising funnel wisp & harbor glint
      painter.set(188, 66, Math.sin(t * 2.4) > 0.2 ? "beaconRed" : "beaconDim");
      const funnelStep = Math.floor(t * 1.5) % 4;
      if (funnelStep < 3) {
        painter.set(207 + (funnelStep === 2 ? 1 : 0), 70 - funnelStep, funnelStep < 2 ? "blue2" : "stoneHi");
      }
      if (lit) {
        const dockIdx = pulse % 2;
        painter.set(dockIdx === 0 ? 186 : 220, 110, "mango");
      }

      // 4) Quiosco del Parque Vargas: palm moth/firefly + finial & arch shimmer when lit
      const mothX = Math.round(296 + Math.sin(t * 0.9) * 4);
      const mothY = Math.round(54 + Math.cos(t * 1.1) * 2);
      painter.set(mothX, mothY, "sun");
      if (lit) {
        if (Math.sin(t * 1.8) > -0.1) painter.set(325, 42, "sun");
        painter.set(320, 68, Math.sin(t * 2.2) > 0 ? "cream" : "sun");
        if (pulse % 2 === 0) painter.set(340, 66, "cream");
      }

      // 5) Edificio de Correos: minimalist roof-ridge pigeon + balcony glint
      const hop = Math.floor(t * 0.45) % 5;
      const pigeonX = 422 + (hop === 2 ? 3 : hop === 3 ? 6 : 0);
      const pigeonY = hop === 2 ? 33 : 34;
      painter.set(pigeonX, pigeonY, "creamWall");
      painter.set(pigeonX - 1, pigeonY, "stoneHi");
      if (lit) {
        const correosXs = [419, 436, 451];
        const cx = correosXs[pulse % correosXs.length];
        painter.set(cx, 55, "sun");
      }

      // 6) Edificio Black Star Line: veranda lantern shimmer along upper Victorian gallery
      const bslXs = [513, 530, 563];
      if (lit) {
        for (let i = 0; i < bslXs.length; i++) {
          if (Math.sin(t * 1.9 + i * 1.8) > -0.15) {
            painter.set(bslXs[i], 58, i === 0 ? "cream" : "sun");
          }
        }
      } else if (Math.sin(t * 1.4) > 0.25) {
        painter.set(530, 58, "mango");
      }

      // 7) Estadio Juan Goban Quiros: red aviation tower beacons + lit floodlight bulbs & press box
      const towerOn = Math.sin(t * 2.8) > 0.15;
      painter.set(592, 8, towerOn ? "beaconRed" : "beaconDim");
      painter.set(655, 8, towerOn ? "beaconRed" : "beaconDim");
      if (lit) {
        const stepL = Math.floor(t * 2.2) % 6;
        painter.set(590 + (stepL % 5), 10 + (stepL % 3) * 2, "paper");
        painter.set(651 + ((stepL + 2) % 6), 10 + ((stepL + 1) % 3) * 2, "paper");
        if (Math.sin(t * 1.7) > 0) painter.set(625, 61, "cream");
      }

      // 8) Pollos Cyro's - Barrio Roosevelt: slow savory kitchen steam wisps above roofline + warm counter glow
      const s1 = Math.floor(t * 1.6) % 5;
      const s2 = Math.floor(t * 1.6 + 2.5) % 5;
      if (s1 < 4) painter.set(710 + (s1 >= 2 ? 1 : 0), 48 - s1, s1 < 2 ? "creamWall" : "foam");
      if (s2 < 4) painter.set(731 + (s2 >= 2 ? 1 : 0), 59 - s2, s2 < 2 ? "creamWall" : "foam");
      if (lit) {
        painter.set(713, 78, "cream");
        if (Math.sin(t * 2.1) > -0.2) painter.set(726, 78, "sun");
      }

      // 9) Parque Nacional Cahuita: trailhead lantern pulse, white-faced capuchin micro-bob & surf breath
      const lanternCol = lit ? (Math.sin(t * 2.3) > 0 ? "paper" : "sun") : Math.sin(t * 1.5) > 0 ? "sun" : "mango";
      painter.set(754, 82, lanternCol);
      const monkeyAlert = t % 3.5 < 0.7;
      const mx = monkeyAlert ? 789 : 788;
      const my = monkeyAlert ? 75 : 76;
      painter.set(788, 76, "darkWood");
      painter.set(mx, my, "foam");
      const cahSurf = Math.floor(t * 0.7) % 3;
      painter.hline(788 + cahSurf * 12, 789 + cahSurf * 12, 105, "surfHi");

      // 10) Rotulo Welcome to WOLABA - Puerto Viejo: the rasta flag wave is a real
      //     spritesheet part now (see partsSprite), so only the sign spotlights stay.
      if (lit) {
        const spotXs = [914, 932, 950];
        painter.set(spotXs[pulse % spotXs.length], 84, "paper");
      }

      // 11) Costa y barcaza de Puerto Viejo: barge waterline ripple + warm cabin porch glow
      const bargeStep = Math.floor(t * 1.1) % 3;
      painter.hline(996 + bargeStep * 14, 997 + bargeStep * 14, 115, bargeStep === 1 ? "surfHi" : "tealHi");
      if (lit) {
        const cabinXs = [991, 1024, 1031];
        for (let i = 0; i < cabinXs.length; i++) {
          if (Math.sin(t * 1.7 + i * 2.1) > -0.25) {
            painter.set(cabinXs[i], 62 - (i > 0 ? 1 : 0), i === 0 ? "cream" : "sun");
          }
        }
      }

      // 12) Punta Uva, Manzanillo y barco Yicel: cove sparkle, Yicel bow surf breath & canopy firefly
      const uvaPhase = Math.floor(t * 0.9) % 2;
      painter.set(1068 + uvaPhase * 6, 102, "surfHi");
      const yicelPhase = Math.floor(t * 0.8) % 2;
      painter.hline(1098 + yicelPhase * 8, 1099 + yicelPhase * 8, 94, Math.sin(t * 1.6) > 0 ? "foam" : "surfHi");
      const ffX = Math.round(1112 + Math.sin(t * 0.85) * 4);
      const ffY = Math.round(62 + Math.cos(t * 1.15) * 2);
      painter.set(ffX, ffY, "sun");
    },
  });

  // Animatable parts extracted by scripts/trace-jetty.mjs into scene.json. They are
  // purely additive: the base composite is already drawn, each part only redraws its
  // tiny box with the current frame, so the scene looks identical until parts load.
  const partsSprite = Sprite({
    x: 0,
    y: 0,
    t: 0,
    context,
    update(dt) {
      if (!reducedQuery.matches) this.t += dt;
    },
    render() {
      if (!state.sceneParts.length) return;
      const lit = state.lit;
      for (const part of state.sceneParts) {
        const { meta, box, sheets } = part;
        if (meta.mode === "lit" && !lit) continue;
        if (meta.mode === "hover" && state.hoveredId !== box.id && state.selectedId !== box.id) continue;
        const sheet = lit && sheets.lit ? sheets.lit : sheets.dusk;
        if (!sheet) continue;
        const frame = reducedQuery.matches ? 0 : Math.floor(this.t * meta.fps) % meta.frames;
        // Integer destination and source: pixel art stays crisp at every pan offset.
        context.drawImage(sheet, frame * meta.w, 0, meta.w, meta.h, box.x, box.y, meta.w, meta.h);
      }
    },
  });

  const lanchaSprite = Sprite({
    x: 0,
    y: 0,
    bx: 176,
    by: 124,
    t: 0,
    context,
    update(dt) {
      this.t += dt;
      if (state.lanchaTargetX !== null) {
        const diff = state.lanchaTargetX - this.bx;
        if (Math.abs(diff) <= 1.2) {
          this.bx = state.lanchaTargetX;
          state.lanchaTargetX = null;
        } else {
          state.lanchaDir = diff >= 0 ? 1 : -1;
          this.bx += Math.sign(diff) * Math.min(Math.abs(diff), dt * 42);
        }
      }
    },
    render() {
      const bob = Math.round(Math.sin(this.t * 1.8) * 0.6);
      drawLancha(painter, this.bx, this.by + bob, state.lanchaDir, state.lanchaTargetX !== null);
    },
  });

  const pelicansSprite = Sprite({
    x: 0,
    y: 0,
    t: 0,
    context,
    update(dt) {
      const speed = state.pelicansBoost ? 2.6 : 1;
      this.t += dt * speed;
      if (state.pelicansBoost && this.t > state.pelicanPass) {
        state.pelicansBoost = false;
      }
    },
    render() {
      const span = 260;
      const base = 76 + ((this.t * 8) % span);
      const birds = [
        [base, 38, 0],
        [base - 15, 42, 1],
        [base + 660, 34, 0],
      ];
      for (const [bx, by, offset] of birds) {
        drawPelican(
          painter,
          bx,
          by + Math.round(Math.sin(this.t * 1.2 + offset) * 1.2),
          Math.floor(this.t * 2.8) + offset
        );
      }
    },
  });

  const sprites = [partsSprite, starsSprite, firefliesSprite, wavesSprite, microDetailsSprite, lanchaSprite, pelicansSprite];

  const rebuildBackdrops = () => {
    if (state.duskImg) state.offBackdrop = buildWideBackdrop(state.canvasW, state.duskImg, false);
    if (state.litImg) state.litBackdrop = buildWideBackdrop(state.canvasW, state.litImg, true);
  };

  const renderFrame = () => {
    context.clearRect(0, 0, state.canvasW, SCENE_H);
    const pan = Math.round(state.cameraPanX);
    const mix = reducedQuery.matches ? (state.lit ? 1 : 0) : state.litMix;
    if (pan !== 0) {
      context.fillStyle = mix >= 0.5 ? "#0f2d54" : PAL.ocean;
      context.fillRect(0, 0, state.canvasW, SKY_PAD + HORIZON_Y);
      context.fillStyle = mix >= 0.5 ? "#041224" : PAL.tide;
      context.fillRect(0, SKY_PAD + HORIZON_Y, state.canvasW, JETTY_H - HORIZON_Y);
    }
    context.save();
    context.translate(pan, 0);
    if (state.offBackdrop && state.litBackdrop && mix > 0.005 && mix < 0.995) {
      context.drawImage(state.offBackdrop, 0, 0);
      context.globalAlpha = mix;
      context.drawImage(state.litBackdrop, 0, 0);
      context.globalAlpha = 1;
    } else {
      const backdrop = mix >= 0.5 && state.litBackdrop ? state.litBackdrop : state.offBackdrop;
      if (backdrop) {
        context.drawImage(backdrop, 0, 0);
      }
    }
    // Sequential sun-set / moon-rise handoff so the two sprites never overlap.
    if (mix < 0.48) {
      const p = mix / 0.48; // 0 = high day sun, 1 = setting sun
      const ease = p * p;
      context.globalAlpha = 1 - ease;
      drawCelestialBody(context, state.canvasW, false, ease * 22);
      context.globalAlpha = 1;
    } else if (mix > 0.52) {
      const p = (1 - mix) / 0.48; // 0 = high night moon, 1 = rising moon
      const ease = p * p;
      context.globalAlpha = 1 - ease;
      drawCelestialBody(context, state.canvasW, true, ease * 22);
      context.globalAlpha = 1;
    }
    context.translate(state.worldX, SKY_PAD);
    for (const sp of sprites) sp.render();
    const boxId = state.hoveredId || state.selectedId;
    if (boxId) {
      const lm = LANDMARKS_BY_ID.get(boxId);
      if (lm) drawHoverBrackets(painter, lm);
    }
    context.restore();
  };

  const syncCanvasWidth = () => {
    const rect = scene.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const targetW = Math.min(2048, Math.max(JETTY_W, Math.ceil(rect.width / (rect.height / SCENE_H))));
    const resized = targetW !== state.canvasW || !state.offBackdrop;
    state.canvasW = targetW;
    state.worldX = Math.max(0, Math.floor((targetW - JETTY_W) / 2));
    if (resized) {
      canvas.width = targetW;
      canvas.height = SCENE_H;
      context.imageSmoothingEnabled = false;
      painter = createCanvasPainter(context, -state.worldX, targetW - state.worldX, JETTY_H, -SKY_PAD);
      rebuildBackdrops();
    }
    const { maxPan } = updatePanBounds();
    if (state.worldX > 0 || maxPan < 4) {
      state.cameraPanX = 0;
      state.targetPanX = 0;
    } else if (!state.panInitialized) {
      // Start at Limón Norte / Isla Uvita / Parque Vargas (left side) so scrolling sweeps naturally Limón -> Manzanillo
      state.cameraPanX = maxPan;
      state.targetPanX = maxPan;
      state.panInitialized = true;
    } else {
      state.cameraPanX = clampPan(state.cameraPanX);
      state.targetPanX = clampPan(state.targetPanX);
    }
    renderFrame();
  };

  const loop = GameLoop({
    blur: true,
    clearCanvas: false,
    context,
    update(dt) {
      const cdt = Math.min(0.05, dt);
      const targetMix = state.lit ? 1 : 0;
      if (reducedQuery.matches) {
        state.litMix = targetMix;
      } else if (Math.abs(targetMix - state.litMix) > 0.002) {
        state.litMix += (targetMix - state.litMix) * (1 - Math.exp(-5.5 * cdt));
      } else {
        state.litMix = targetMix;
      }
      if (state.tourActive && !reducedQuery.matches) {
        const { maxPan } = getPanBounds();
        if (maxPan > 4) {
          state.targetPanX += state.tourDir * cdt * 26;
          if (state.targetPanX <= -maxPan) {
            state.targetPanX = -maxPan;
            state.tourDir = 1;
          } else if (state.targetPanX >= maxPan) {
            state.targetPanX = maxPan;
            state.tourDir = -1;
          }
          const prevZone = state.zoneIndex;
          syncZoneIndexFromPan(state.targetPanX);
          if (state.zoneIndex !== prevZone) {
            const z = COAST_ZONES[state.zoneIndex];
            setCaption(t(z.es, z.en));
          }
        }
      }
      const panDiff = state.targetPanX - state.cameraPanX;
      if (Math.abs(panDiff) > 0.08) {
        state.cameraPanX += panDiff * (1 - Math.exp(-9 * cdt));
      } else {
        state.cameraPanX = state.targetPanX;
      }
      for (const sp of sprites) sp.update(cdt);
    },
    render() {
      renderFrame();
    },
  });

  const sendLaunchTo = (vx, vy = 124) => {
    const minBx = 16 - state.worldX;
    const maxBx = state.canvasW - state.worldX - 32;
    const clampedX = Math.max(minBx, Math.min(maxBx, Math.round(vx - 8)));
    const clampedY = Math.max(HORIZON_Y + 5, Math.min(JETTY_H - 6, Math.round(vy)));
    state.ripples.push({ x: Math.round(vx), y: clampedY, age: reducedQuery.matches ? 0.25 : 0 });
    if (reducedQuery.matches) {
      lanchaSprite.bx = clampedX;
      state.lanchaTargetX = null;
    } else {
      state.lanchaTargetX = clampedX;
    }
  };

  const triggerPelicans = () => {
    state.pelicansBoost = true;
    state.pelicanPass = pelicansSprite.t + 10;
    if (reducedQuery.matches) {
      pelicansSprite.t += 4;
    }
    renderFrame();
  };

  const toggleLights = (captionEs, captionEn, panCenterX = null) => {
    state.lit = !state.lit;
    if (captionEs && captionEn) setCaption(t(captionEs, captionEn));
    if (panCenterX != null) panToX(panCenterX);
    syncButtons();
    renderFrame();
  };

  const activateLandmark = (lm) => {
    state.tourActive = false;
    state.selectedId = lm.id;
    panToX(lm.x + lm.w * 0.5);
    if (lm.action === "lights") {
      toggleLights(lm.es, lm.en, null);
    } else if (lm.action === "launch") {
      sendLaunchTo(lm.x + lm.w * 0.5, 124);
      setCaption(t(lm.es, lm.en));
      syncButtons();
      renderFrame();
    } else if (lm.action === "pelicans") {
      triggerPelicans();
      setCaption(t(lm.es, lm.en));
      syncButtons();
      renderFrame();
    }
  };

  const stepZone = (delta) => {
    state.tourActive = false;
    const len = COAST_ZONES.length;
    state.zoneIndex = (state.zoneIndex + delta + len) % len;
    const zone = COAST_ZONES[state.zoneIndex];
    state.selectedId = zone.landmarkId;
    setCaption(t(zone.es, zone.en));
    panToX(zone.centerX);
    syncButtons();
    renderFrame();
  };

  for (const btn of panButtons) {
    btn.addEventListener("click", () => {
      stepZone(btn.dataset.jettyPan === "prev" ? -1 : 1);
    });
  }

  for (const btn of toggleButtons) {
    btn.addEventListener("click", () => {
      const kind = btn.dataset.jettyToggle;
      if (kind === "lights") {
        toggleLights(
          state.lit
            ? "Limón a Manzanillo - luces apagadas"
            : "Limón a Manzanillo - iluminación nocturna",
          state.lit
            ? "Limón to Manzanillo - lights off"
            : "Limón to Manzanillo - evening lights on"
        );
      } else if (kind === "tour") {
        if (reducedQuery.matches) {
          stepZone(1);
          return;
        }
        state.tourActive = !state.tourActive;
        if (state.tourActive) {
          const { maxPan } = getPanBounds();
          if (state.cameraPanX <= -maxPan + 4) state.tourDir = 1;
          else if (state.cameraPanX >= maxPan - 4) state.tourDir = -1;
          const z = COAST_ZONES[state.zoneIndex];
          setCaption(t(z.es, z.en));
        } else {
          setCaption(defaultCaption);
        }
        syncButtons();
        renderFrame();
      }
    });
  }

  const pointerToWorld = (event) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    if (!state.bounds.ready) updatePanBounds(rect);
    const { scale, offsetX, offsetY } = state.bounds;
    const vx = (event.clientX - rect.left - offsetX) / scale - state.worldX - state.cameraPanX;
    const vy = (event.clientY - rect.top - offsetY) / scale - SKY_PAD;
    return { vx, vy };
  };

  // Smooth 1:1 horizontal drag across the 12 landmarks without blocking vertical page scroll
  let drag = null;
  canvas.addEventListener("pointerdown", (event) => {
    if (event.button && event.button !== 0) return;
    const { maxPan, scale } = updatePanBounds();
    drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startPan: state.cameraPanX,
      scale,
      maxPan,
      dragging: false,
    };
  });

  canvas.addEventListener("pointermove", (event) => {
    if (drag && event.pointerId === drag.pointerId) {
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (!drag.dragging && drag.maxPan > 4 && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
        drag.dragging = true;
        state.tourActive = false;
        syncButtons();
        canvas.classList.add("is-dragging");
        try {
          canvas.setPointerCapture(event.pointerId);
        } catch {
          /* ignore synthetic events without active pointer */
        }
      }
      if (drag.dragging) {
        const nextPan = Math.max(-drag.maxPan, Math.min(drag.maxPan, drag.startPan + dx / drag.scale));
        state.cameraPanX = nextPan;
        state.targetPanX = nextPan;
        syncZoneIndexFromPan(nextPan);
        if (loop.isStopped) renderFrame();
        return;
      }
    }

    if (event.pointerType !== "mouse") return;
    const pt = pointerToWorld(event);
    if (!pt) return;
    const lm = hitLandmark(pt.vx, pt.vy);
    const nextHover = lm ? lm.id : null;
    if (nextHover !== state.hoveredId) {
      state.hoveredId = nextHover;
      setCaption(lm ? t(lm.es, lm.en) : defaultCaption);
      if (reducedQuery.matches) renderFrame();
    }
  });

  const endDrag = (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    if (drag.dragging) {
      state.suppressNextClick = true;
      canvas.classList.remove("is-dragging");
      try {
        if (canvas.hasPointerCapture(event.pointerId)) {
          canvas.releasePointerCapture(event.pointerId);
        }
      } catch {
        /* ignore */
      }
    }
    drag = null;
  };

  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  canvas.addEventListener("pointerleave", () => {
    if (!state.hoveredId) return;
    state.hoveredId = null;
    setCaption(defaultCaption);
    if (reducedQuery.matches) renderFrame();
  });

  canvas.addEventListener("click", (event) => {
    if (state.suppressNextClick) {
      state.suppressNextClick = false;
      return;
    }
    const pt = pointerToWorld(event);
    if (!pt) return;
    const lm = hitLandmark(pt.vx, pt.vy);
    if (lm) {
      activateLandmark(lm);
      return;
    }
    if (pt.vy >= HORIZON_Y - 2) {
      sendLaunchTo(pt.vx, pt.vy);
      setCaption(t("Mar Caribe - lancha rumbo al punto", "Caribbean Sea - panga heading across the bay"));
      renderFrame();
      return;
    }
    toggleLights(
      state.lit
        ? "Limón a Manzanillo - luces apagadas"
        : "Limón a Manzanillo - iluminación nocturna",
      state.lit
        ? "Limón to Manzanillo - lights off"
        : "Limón to Manzanillo - evening lights on"
    );
  });

  let inView = false;
  const syncLoop = () => {
    if (inView && !document.hidden && !reducedQuery.matches) {
      if (loop.isStopped) loop.start();
    } else {
      if (!loop.isStopped) loop.stop();
      renderFrame();
    }
  };

  const observer = new IntersectionObserver(
    (entries) => {
      inView = entries.some((entry) => entry.isIntersecting);
      syncLoop();
    },
    { rootMargin: "120px 0px" }
  );
  observer.observe(scene);
  if (typeof ResizeObserver === "function") {
    new ResizeObserver(syncCanvasWidth).observe(scene);
  }
  window.addEventListener("resize", syncCanvasWidth, { passive: true });
  document.addEventListener("visibilitychange", syncLoop);
  reducedQuery.addEventListener("change", syncLoop);

  syncButtons();

  // Make day-sky (#0F5E8E) and stadium blue-halo background pixels transparent on
  // lit spritesheets so they never stamp a bright-blue box over the dark night sky.
  const chromaKeyPartSheet = (img, clearStadiumHalo = false) => {
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const cx = c.getContext("2d", { willReadFrequently: true });
    if (!cx) return img;
    cx.drawImage(img, 0, 0);
    const id = cx.getImageData(0, 0, c.width, c.height);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const isSky = Math.abs(r - 15) <= 6 && Math.abs(g - 94) <= 6 && Math.abs(b - 142) <= 6;
      const isHalo = clearStadiumHalo && (
        (Math.abs(r - 21) <= 6 && Math.abs(g - 112) <= 6 && Math.abs(b - 163) <= 6) ||
        (Math.abs(r - 49) <= 6 && Math.abs(g - 112) <= 6 && Math.abs(b - 173) <= 6)
      );
      if (isSky || isHalo) d[i + 3] = 0;
    }
    cx.putImageData(id, 0, 0);
    return c;
  };

  // Parts load lazily after the base panorama: a late or failed fetch never blocks
  // the scene, and nothing is drawn until a sheet is ready.
  const loadSceneParts = () => {
    fetch(SCENE_URL)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || !Array.isArray(data.landmarks)) return;
        const jobs = [];
        for (const lm of data.landmarks) {
          for (const meta of lm.parts || []) {
            // scene.json part x/y are landmark-local, so offset them by the landmark
            // origin: the sheet is then drawn in panorama space like the backdrop.
            const part = { meta, box: { id: lm.id, x: lm.x + meta.x, y: lm.y + meta.y }, sheets: {} };
            for (const variant of ["dusk", "lit"]) {
              const file = meta[variant];
              if (!file) continue;
              jobs.push(
                loadImage(`/assets/art/scene/${file}`)
                  .then((img) => {
                    part.sheets[variant] =
                      variant === "lit" ? chromaKeyPartSheet(img, meta.name === "floodlights") : img;
                  })
                  .catch(() => {})
              );
            }
            state.sceneParts.push(part);
          }
        }
        return Promise.all(jobs).then(() => {
          if (loop.isStopped) renderFrame();
        });
      })
      .catch(() => {
        /* scene parts are optional: the base panorama already renders everything */
      });
  };

  Promise.all([loadImage(DUSK_URL), loadImage(LIT_URL)])
    .then(([duskImg, litImg]) => {
      state.duskImg = duskImg;
      state.litImg = litImg;
      syncCanvasWidth();
      rebuildBackdrops();
      renderFrame();
      scene.classList.add("has-canvas");
      loadSceneParts();
      loadBrowserWasmKernels().then((wasm) => {
        if (wasm && (state.duskImg || state.litImg)) rebuildBackdrops();
      });
    })
    .catch(() => {
      /* static PNG fallback remains visible cleanly */
    });
}
