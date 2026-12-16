import { init, Sprite, GameLoop } from "kontra";
import { $, $$ } from "./helpers.js";
import { t } from "./i18n.js";
import { loadImage } from "./media.js";
import {
  JETTY_W,
  JETTY_H,
  HORIZON_Y,
  LANDMARKS,
  PAL,
  createCanvasPainter,
  buildWideBackdrop,
  drawLancha,
  drawPelican,
  drawHoverBrackets,
} from "./jetty-art.js";

const DUSK_URL = "/assets/art/jetty.png";
const LIT_URL = "/assets/art/jetty-lit.png";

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

  const captionEl = $("[data-jetty-caption]", scene);
  const lightsBtn = $('[data-jetty-toggle="lights"]', scene);
  const launchBtn = $('[data-jetty-toggle="launch"]', scene);
  const pelicansBtn = $('[data-jetty-toggle="pelicans"]', scene);
  const toggleButtons = $$("[data-jetty-toggle]", scene);

  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  const { canvas, context } = init(canvasEl);
  context.imageSmoothingEnabled = false;

  const state = {
    canvasW: JETTY_W,
    worldX: 0,
    lit: false,
    pelicansBoost: false,
    launchActive: false,
    hoveredId: null,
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
    panHoldTimer: 0,
    ripples: [],
    lanchaTargetX: null,
    lanchaDir: -1,
  };

  let painter = createCanvasPainter(context, 0, JETTY_W, JETTY_H);

  const defaultCaption = t(
    "Puerto Limón y Puerto Viejo, toca un punto o el mar",
    "Port of Limón & Puerto Viejo, tap a landmark or the sea"
  );

  const setCaption = (msg) => {
    if (captionEl && captionEl.textContent !== msg) {
      captionEl.textContent = msg;
    }
  };

  const syncButtons = () => {
    lightsBtn?.setAttribute("aria-pressed", String(state.lit));
    launchBtn?.setAttribute("aria-pressed", String(state.launchActive));
    pelicansBtn?.setAttribute("aria-pressed", String(state.pelicansBoost));
    scene.classList.toggle("is-on", state.lit);
  };

  const getPanBounds = () => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      return { scale: 1, offsetX: 0, offsetY: 0, maxPan: 0 };
    }
    const scale = Math.max(rect.width / state.canvasW, rect.height / JETTY_H);
    const offsetX = (rect.width - state.canvasW * scale) * 0.5;
    const offsetY = rect.height - JETTY_H * scale;
    const visibleW = rect.width / scale;
    const maxPan = Math.max(0, (JETTY_W - visibleW) * 0.5);
    return { scale, offsetX, offsetY, maxPan };
  };

  const panToX = (targetCenterX) => {
    const { maxPan } = getPanBounds();
    if (maxPan < 8) {
      state.targetPanX = 0;
      return;
    }
    const desired = Math.max(-maxPan, Math.min(maxPan, JETTY_W * 0.5 - targetCenterX));
    state.targetPanX = Math.round(desired);
    state.panHoldTimer = 4.6;
    if (reducedQuery.matches) {
      state.cameraPanX = state.targetPanX;
    }
  };

  const stars = [
    { x: 64, y: 15, phase: 0.2 },
    { x: 148, y: 11, phase: 1.7 },
    { x: 266, y: 13, phase: 2.9 },
    { x: 388, y: 17, phase: 0.8 },
    { x: 472, y: 12, phase: 3.4 },
    { x: 556, y: 19, phase: 2.1 },
    { x: 612, y: 15, phase: 4.0 },
  ];

  const fireflies = [
    { bx: 205, by: 46, phase: 0.4, speed: 1.3 },
    { bx: 218, by: 62, phase: 1.8, speed: 1.1 },
    { bx: 244, by: 36, phase: 2.7, speed: 1.4 },
    { bx: 274, by: 54, phase: 3.9, speed: 1.2 },
    { bx: 292, by: 72, phase: 5.1, speed: 1.5 },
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
      // Gentle twinkling amber shimmer below illuminated piers & Correos facade
      const pInt = Math.floor(state.fireflyT);
      for (let i = 0; i < 6; i++) {
        const rx = 112 + i * 24 + ((pInt + i) % 3);
        const ry = 117 + ((i + pInt) % 7);
        painter.hline(rx, rx + 2, ry, i % 2 === 0 ? "sun" : "mango");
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
      for (let i = 0; i < 10; i++) {
        const sx = -state.worldX + ((step * 19 + i * 73) % Math.max(120, state.canvasW - 14));
        const sy = HORIZON_Y + 5 + ((i * 7 + step) % 28);
        painter.hline(sx, sx + 2, sy, i % 2 === 0 ? "tealHi" : "blue4");
      }
      for (const r of state.ripples) {
        const rad = Math.round(2 + r.age * 13);
        const ry = Math.max(HORIZON_Y + 2, Math.round(r.y));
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

  const lanchaSprite = Sprite({
    x: 0,
    y: 0,
    bx: 416,
    by: 112,
    t: 0,
    context,
    update(dt) {
      this.t += dt;
      if (state.lanchaTargetX !== null) {
        const diff = state.lanchaTargetX - this.bx;
        if (Math.abs(diff) <= 1.2) {
          this.bx = state.lanchaTargetX;
          state.lanchaTargetX = null;
          if (state.launchActive) {
            state.launchActive = false;
            syncButtons();
          }
        } else {
          state.lanchaDir = diff >= 0 ? 1 : -1;
          this.bx += Math.sign(diff) * Math.min(Math.abs(diff), dt * 32);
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
      const speed = state.pelicansBoost ? 2.8 : 1;
      this.t += dt * speed;
      if (state.pelicansBoost && this.t > state.pelicanPass) {
        state.pelicansBoost = false;
        syncButtons();
      }
    },
    render() {
      const span = 180;
      const base = 345 + ((this.t * 7.5) % span);
      const birds = [
        [base, 44, 0],
        [base - 14, 48, 1],
        [base - 26, 42, 0],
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

  const sprites = [starsSprite, firefliesSprite, wavesSprite, lanchaSprite, pelicansSprite];

  const rebuildBackdrops = () => {
    if (state.duskImg) state.offBackdrop = buildWideBackdrop(state.canvasW, state.duskImg);
    if (state.litImg) state.litBackdrop = buildWideBackdrop(state.canvasW, state.litImg);
  };

  const renderFrame = () => {
    context.clearRect(0, 0, state.canvasW, JETTY_H);
    const pan = Math.round(state.cameraPanX);
    if (pan !== 0) {
      context.fillStyle = PAL.tide;
      context.fillRect(0, HORIZON_Y, state.canvasW, JETTY_H - HORIZON_Y);
    }
    const backdrop = state.lit && state.litBackdrop ? state.litBackdrop : state.offBackdrop;
    context.save();
    context.translate(pan, 0);
    if (backdrop) {
      context.drawImage(backdrop, 0, 0);
    }
    context.translate(state.worldX, 0);
    for (const sp of sprites) sp.render();
    if (state.hoveredId) {
      const lm = LANDMARKS.find((item) => item.id === state.hoveredId);
      if (lm) drawHoverBrackets(painter, lm);
    }
    context.restore();
  };

  const syncCanvasWidth = () => {
    const rect = scene.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const targetW = Math.min(1800, Math.max(JETTY_W, Math.ceil(rect.width / (rect.height / JETTY_H))));
    if (targetW === state.canvasW && state.offBackdrop) return;
    state.canvasW = targetW;
    state.worldX = Math.max(0, Math.floor((targetW - JETTY_W) / 2));
    canvas.width = targetW;
    canvas.height = JETTY_H;
    context.imageSmoothingEnabled = false;
    painter = createCanvasPainter(context, -state.worldX, targetW - state.worldX, JETTY_H);
    rebuildBackdrops();
    if (state.worldX > 0) {
      state.cameraPanX = 0;
      state.targetPanX = 0;
    }
    renderFrame();
  };

  const loop = GameLoop({
    fps: 30,
    blur: true,
    clearCanvas: false,
    context,
    update(dt) {
      if (state.panHoldTimer > 0) {
        state.panHoldTimer -= dt;
        if (state.panHoldTimer <= 0) state.targetPanX = 0;
      }
      if (Math.abs(state.targetPanX - state.cameraPanX) > 0.25) {
        state.cameraPanX += (state.targetPanX - state.cameraPanX) * Math.min(1, dt * 6);
      } else {
        state.cameraPanX = state.targetPanX;
      }
      for (const sp of sprites) sp.update(dt);
    },
    render() {
      renderFrame();
    },
  });

  const sendLaunchTo = (vx, vy = 114) => {
    const minBx = 16 - state.worldX;
    const maxBx = state.canvasW - state.worldX - 32;
    const clampedX = Math.max(minBx, Math.min(maxBx, Math.round(vx - 8)));
    const clampedY = Math.max(HORIZON_Y + 4, Math.min(JETTY_H - 6, Math.round(vy)));
    state.ripples.push({ x: Math.round(vx), y: clampedY, age: reducedQuery.matches ? 0.25 : 0 });
    state.launchActive = !reducedQuery.matches;
    if (reducedQuery.matches) {
      lanchaSprite.bx = clampedX;
      state.lanchaTargetX = null;
    } else {
      state.lanchaTargetX = clampedX;
    }
    syncButtons();
  };

  const triggerPelicans = () => {
    state.pelicansBoost = !state.pelicansBoost;
    if (state.pelicansBoost) {
      state.pelicanPass = pelicansSprite.t + 12;
      if (reducedQuery.matches) {
        pelicansSprite.t += 4;
      }
    }
    setCaption(
      t("Isla Uvita (Quiribrí) - pelícanos en la bahía", "Isla Uvita (Quiribrí) - pelicans across the bay")
    );
    panToX(448);
    syncButtons();
    renderFrame();
  };

  const toggleLights = (captionEs, captionEn, panCenterX) => {
    state.lit = !state.lit;
    setCaption(t(captionEs, captionEn));
    if (panCenterX != null) panToX(panCenterX);
    syncButtons();
    renderFrame();
  };

  const activateLandmark = (lmId) => {
    if (lmId === "correos") {
      toggleLights(
        state.lit ? "Correos de Limón - luces apagadas" : "Correos de Limón - ventanas encendidas",
        state.lit ? "Limón Post Office - lights off" : "Limón Post Office - evening glow",
        144
      );
    } else if (lmId === "kiosco") {
      toggleLights(
        state.lit ? "Parque Vargas y Kiosco - tarde en calma" : "Parque Vargas y Kiosco - velada iluminada",
        state.lit ? "Parque Vargas Kiosk - quiet dusk" : "Parque Vargas Kiosk - pavilion lit",
        248
      );
    } else if (lmId === "muelle") {
      toggleLights(
        state.lit ? "Muelle y Catedral - faroles apagados" : "Muelle y Catedral - faroles encendidos",
        state.lit ? "Limón Pier & Cathedral - lamps off" : "Limón Pier & Cathedral - pier lamps on",
        356
      );
    } else if (lmId === "uvita") {
      triggerPelicans();
    } else if (lmId === "puertoviejo") {
      const nextX = lanchaSprite.bx > 450 ? 340 : 504;
      sendLaunchTo(nextX, 114);
      setCaption(
        t(
          "Puerto Viejo y la barcaza - lancha en la ensenada",
          "Puerto Viejo & the barge - launch in the cove"
        )
      );
      panToX(528);
      renderFrame();
    }
  };

  for (const btn of toggleButtons) {
    btn.addEventListener("click", () => {
      const kind = btn.dataset.jettyToggle;
      if (kind === "lights") {
        toggleLights(
          state.lit ? "Puerto Limón - atardecer tranquilo" : "Puerto Limón - iluminación nocturna",
          state.lit ? "Puerto Limón - quiet twilight" : "Puerto Limón - evening lights on",
          240
        );
      } else if (kind === "launch") {
        const nextX = lanchaSprite.bx > 360 ? 290 : 488;
        sendLaunchTo(nextX, 112);
        setCaption(t("Bahía de Limón - lancha costeando el muelle", "Limón Bay - panga cruising the bay"));
        panToX(nextX);
        renderFrame();
      } else if (kind === "pelicans") {
        triggerPelicans();
      }
    });
  }

  const pointerToWorld = (event) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const { scale, offsetX, offsetY } = getPanBounds();
    const vx = (event.clientX - rect.left - offsetX) / scale - state.worldX - state.cameraPanX;
    const vy = (event.clientY - rect.top - offsetY) / scale;
    return { vx, vy };
  };

  canvas.addEventListener("pointermove", (event) => {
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

  canvas.addEventListener("pointerleave", () => {
    if (!state.hoveredId) return;
    state.hoveredId = null;
    setCaption(defaultCaption);
    if (reducedQuery.matches) renderFrame();
  });

  canvas.addEventListener("click", (event) => {
    const pt = pointerToWorld(event);
    if (!pt) return;
    const lm = hitLandmark(pt.vx, pt.vy);
    if (lm) {
      activateLandmark(lm.id);
      return;
    }
    if (pt.vy >= HORIZON_Y - 2) {
      sendLaunchTo(pt.vx, pt.vy);
      setCaption(t("Mar Caribe - lancha rumbo al punto", "Caribbean Sea - panga heading across the bay"));
      renderFrame();
      return;
    }
    toggleLights(
      state.lit ? "Puerto Limón - atardecer tranquilo" : "Puerto Limón - iluminación nocturna",
      state.lit ? "Puerto Limón - quiet twilight" : "Puerto Limón - evening lights on",
      null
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
  document.addEventListener("visibilitychange", syncLoop);
  reducedQuery.addEventListener("change", syncLoop);

  syncButtons();

  Promise.all([loadImage(DUSK_URL), loadImage(LIT_URL)])
    .then(([duskImg, litImg]) => {
      state.duskImg = duskImg;
      state.litImg = litImg;
      syncCanvasWidth();
      rebuildBackdrops();
      renderFrame();
      scene.classList.add("has-canvas");
    })
    .catch(() => {
      /* static PNG fallback remains visible cleanly */
    });
}
