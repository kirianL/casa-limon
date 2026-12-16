import { init, Sprite, GameLoop } from "kontra";
import { $, $$ } from "./helpers.js";
import { t } from "./i18n.js";
import {
  JETTY_W,
  JETTY_H,
  HORIZON_Y,
  LANDMARKS,
  PAL,
  createCanvasPainter,
  paintWideBackdrop,
  drawCraneRig,
  drawPalmCrown,
  drawLighthouseBeam,
  drawGarlandAndWaterLights,
  drawSailboat,
  drawLancha,
  drawPelican,
  drawHoverBrackets,
} from "./jetty-art.js";

function makeOffscreen(canvasW, lit) {
  const c = document.createElement("canvas");
  c.width = canvasW;
  c.height = JETTY_H;
  const cx = c.getContext("2d");
  if (!cx) return c;
  cx.imageSmoothingEnabled = false;
  paintWideBackdrop(cx, canvasW, { lit });
  return c;
}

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
  const beaconBtn = $('[data-jetty-toggle="beacon"]', scene);
  const craneBtn = $('[data-jetty-toggle="crane"]', scene);
  const toggleButtons = $$("[data-jetty-toggle]", scene);

  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  const { canvas, context } = init(canvasEl);
  context.imageSmoothingEnabled = false;

  const state = {
    canvasW: JETTY_W,
    worldX: 0,
    lit: false,
    beaconOn: true,
    craneActive: false,
    hoveredId: null,
    selectedId: null,
    craneT: 0,
    palmT: 0,
    beaconAngle: 0.35,
    flashTimer: 0,
    garlandPhase: 0,
    wavePhase: 0,
    cameraPanX: 0,
    targetPanX: 0,
    panHoldTimer: 0,
    ripples: [],
    lanchaTargetX: null,
    lanchaDir: 1,
  };

  let painter = createCanvasPainter(context, 0, JETTY_W, JETTY_H);
  let offBackdrop = makeOffscreen(JETTY_W, false);
  let litBackdrop = makeOffscreen(JETTY_W, true);

  const defaultCaption = t(
    "Puerto Limón, toca un hito o el mar",
    "Port of Limón, tap a landmark or the sea"
  );

  const setCaption = (msg) => {
    if (captionEl && captionEl.textContent !== msg) {
      captionEl.textContent = msg;
    }
  };

  const syncButtons = () => {
    lightsBtn?.setAttribute("aria-pressed", String(state.lit));
    beaconBtn?.setAttribute("aria-pressed", String(state.beaconOn));
    craneBtn?.setAttribute("aria-pressed", String(state.craneActive));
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

  const panToLandmark = (lmId) => {
    const lm = LANDMARKS.find((item) => item.id === lmId);
    if (!lm) return;
    const { maxPan } = getPanBounds();
    if (maxPan < 8) {
      state.targetPanX = 0;
      return;
    }
    const desired = Math.max(-maxPan, Math.min(maxPan, JETTY_W * 0.5 - (lm.x + lm.w * 0.5)));
    state.targetPanX = Math.round(desired);
    state.panHoldTimer = 4.6;
    if (reducedQuery.matches) {
      state.cameraPanX = state.targetPanX;
    }
  };

  const fireflies = [
    { bx: 212, by: 28, phase: 0.4, speed: 1.4 },
    { bx: 222, by: 36, phase: 1.9, speed: 1.1 },
    { bx: 256, by: 27, phase: 3.1, speed: 1.6 },
    { bx: 248, by: 35, phase: 4.5, speed: 1.2 },
    { bx: 204, by: 33, phase: 2.3, speed: 1.3 },
  ];

  // Kontra Sprites (all at x:0, y:0 so GameObject.render() does not double-translate coordinates)
  const craneSprite = Sprite({
    x: 0,
    y: 0,
    context,
    update(dt) {
      if (!state.craneActive) return;
      state.craneT += dt * 1.45;
    },
    render() {
      drawCraneRig(painter, { craneT: state.craneT, lit: state.lit });
    },
  });

  const palmsSprite = Sprite({
    x: 0,
    y: 0,
    context,
    update(dt) {
      state.palmT += dt * 1.35;
    },
    render() {
      const swayL = Math.round(Math.sin(state.palmT) * 0.75);
      const swayR = Math.round(Math.sin(state.palmT + 1.1) * 0.75);
      drawPalmCrown(painter, 215, 22, swayL);
      drawPalmCrown(painter, 263, 23, swayR);
    },
  });

  const beaconSprite = Sprite({
    x: 0,
    y: 0,
    ox: 340,
    oy: 28,
    context,
    update(dt) {
      if (state.flashTimer > 0) state.flashTimer = Math.max(0, state.flashTimer - dt);
      if (state.beaconOn) state.beaconAngle += dt * 0.82;
    },
    render() {
      if (!state.beaconOn && state.flashTimer <= 0) return;
      drawLighthouseBeam(painter, this.ox, this.oy, state.beaconAngle, state.flashTimer > 0);
    },
  });

  const garlandSprite = Sprite({
    x: 0,
    y: 0,
    context,
    update(dt) {
      state.garlandPhase += dt * 2.2;
    },
    render() {
      drawGarlandAndWaterLights(painter, { lit: state.lit, phase: state.garlandPhase });
      if (!state.lit) return;
      for (const ff of fireflies) {
        const fx = Math.round(ff.bx + Math.sin(state.garlandPhase * ff.speed * 0.35 + ff.phase) * 3);
        const fy = Math.round(ff.by + Math.cos(state.garlandPhase * ff.speed * 0.45 + ff.phase) * 2);
        const bright = Math.sin(state.garlandPhase * ff.speed + ff.phase) > 0;
        painter.set(fx, fy, bright ? "cream" : "sun");
      }
    },
  });

  const sailboatSprite = Sprite({
    x: 0,
    y: 0,
    bx: 416,
    by: HORIZON_Y + 7,
    vx: 2.2,
    t: 0,
    context,
    update(dt) {
      this.t += dt;
      this.bx += this.vx * dt;
      if (this.bx > 452) this.vx = -2.2;
      if (this.bx < 394) this.vx = 2.2;
    },
    render() {
      const bob = Math.round(Math.sin(this.t * 1.4) * 0.65);
      drawSailboat(painter, this.bx, this.by + bob);
    },
  });

  const lanchaSprite = Sprite({
    x: 0,
    y: 0,
    bx: 30,
    by: HORIZON_Y + 9,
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
          this.bx += Math.sign(diff) * Math.min(Math.abs(diff), dt * 24);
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
      this.t += dt;
    },
    render() {
      const x1 = 368 + ((this.t * 4.5) % 86);
      const x2 = 380 + ((this.t * 4.5 + 14) % 86);
      const wing1 = Math.floor(this.t * 2.6);
      const wing2 = Math.floor(this.t * 2.6 + 1);
      drawPelican(painter, x1, 21 + Math.round(Math.sin(this.t * 1.3)), wing1);
      drawPelican(painter, x2, 25 + Math.round(Math.cos(this.t * 1.1)), wing2);
    },
  });

  const wavesSprite = Sprite({
    x: 0,
    y: 0,
    context,
    update(dt) {
      state.wavePhase += dt * 1.8;
      for (let i = state.ripples.length - 1; i >= 0; i--) {
        state.ripples[i].age += dt;
        if (state.ripples[i].age >= 1.1) state.ripples.splice(i, 1);
      }
    },
    render() {
      const step = Math.floor(state.wavePhase);
      for (let i = 0; i < 9; i++) {
        const sx = -state.worldX + ((step * 17 + i * 83) % Math.max(120, state.canvasW - 12));
        const sy = HORIZON_Y + 4 + ((i * 5 + step) % 20);
        painter.hline(sx, sx + 2, sy, i % 2 === 0 ? "blue4" : "blue5");
      }
      for (const r of state.ripples) {
        const rad = Math.round(2 + r.age * 11);
        const ry = Math.max(HORIZON_Y + 1, Math.round(r.y));
        const col = r.age < 0.55 ? "cream" : "blue3";
        painter.hline(r.x - rad, r.x - rad + 2, ry, col);
        painter.hline(r.x + rad - 2, r.x + rad, ry, col);
        if (rad > 4) {
          painter.hline(r.x - Math.round(rad * 0.55), r.x + Math.round(rad * 0.55), ry - 2, "blue4");
          painter.hline(r.x - Math.round(rad * 0.55), r.x + Math.round(rad * 0.55), ry + 2, "blue4");
        }
      }
    },
  });

  const sprites = [
    palmsSprite,
    beaconSprite,
    craneSprite,
    garlandSprite,
    wavesSprite,
    sailboatSprite,
    lanchaSprite,
    pelicansSprite,
  ];

  const renderFrame = () => {
    context.clearRect(0, 0, state.canvasW, JETTY_H);
    const pan = Math.round(state.cameraPanX);
    if (pan !== 0) {
      context.fillStyle = PAL.tide;
      context.fillRect(0, HORIZON_Y, state.canvasW, JETTY_H - HORIZON_Y);
    }
    context.save();
    context.translate(pan, 0);
    context.drawImage(state.lit ? litBackdrop : offBackdrop, 0, 0);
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
    const targetW = Math.min(1400, Math.max(JETTY_W, Math.ceil(rect.width / (rect.height / JETTY_H))));
    if (targetW === state.canvasW) return;
    state.canvasW = targetW;
    state.worldX = Math.max(0, Math.floor((targetW - JETTY_W) / 2));
    canvas.width = targetW;
    canvas.height = JETTY_H;
    context.imageSmoothingEnabled = false;
    painter = createCanvasPainter(context, -state.worldX, targetW - state.worldX, JETTY_H);
    offBackdrop = makeOffscreen(targetW, false);
    litBackdrop = makeOffscreen(targetW, true);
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

  const activateLandmark = (lmId) => {
    state.selectedId = lmId;
    if (lmId === "crane") {
      state.craneActive = !state.craneActive;
      if (reducedQuery.matches) state.craneT = state.craneActive ? 1.45 : 0;
      setCaption(
        state.craneActive
          ? t("Grúa del muelle - moviendo contenedor", "Port gantry crane - hoisting container")
          : t("Grúa del muelle - en espera", "Port gantry crane - parked")
      );
      panToLandmark("crane");
    } else if (lmId === "uvita") {
      state.beaconOn = !state.beaconOn;
      if (state.beaconOn) state.flashTimer = 0.85;
      setCaption(
        state.beaconOn
          ? t("Faro de Isla Uvita - haz activo", "Isla Uvita Lighthouse - beam active")
          : t("Faro de Isla Uvita - luz en espera", "Isla Uvita Lighthouse - beacon off")
      );
      panToLandmark("uvita");
    } else {
      state.lit = !state.lit;
      if (lmId === "blackstar") {
        setCaption(
          state.lit
            ? t("Black Star Line (1922) - luces encendidas", "Black Star Line (1922) - lights on")
            : t("Black Star Line (1922) - luces apagadas", "Black Star Line (1922) - lights off")
        );
      } else if (lmId === "kiosco") {
        setCaption(
          state.lit
            ? t("Kiosco del Parque Vargas - velada en el malecón", "Parque Vargas Kiosk - evening glow")
            : t("Kiosco del Parque Vargas - brisa en calma", "Parque Vargas Kiosk - quiet seawall")
        );
      } else {
        setCaption(
          state.lit
            ? t("Muelle de Limón - guirnalda encendida", "Timber pier - string lights on")
            : t("Muelle de Limón - guirnalda apagada", "Timber pier - string lights off")
        );
      }
      panToLandmark(lmId);
    }
    syncButtons();
    renderFrame();
  };

  for (const btn of toggleButtons) {
    btn.addEventListener("click", () => {
      const kind = btn.dataset.jettyToggle;
      if (kind === "lights") activateLandmark("blackstar");
      else if (kind === "beacon") activateLandmark("uvita");
      else if (kind === "crane") activateLandmark("crane");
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
    if (pt.vy >= HORIZON_Y - 1) {
      const minBx = 12 - state.worldX;
      const maxBx = state.canvasW - state.worldX - 28;
      const clampedX = Math.max(minBx, Math.min(maxBx, Math.round(pt.vx - 7)));
      const clampedY = Math.max(HORIZON_Y + 3, Math.min(JETTY_H - 5, Math.round(pt.vy)));
      state.ripples.push({ x: Math.round(pt.vx), y: clampedY, age: reducedQuery.matches ? 0.25 : 0 });
      if (reducedQuery.matches) {
        lanchaSprite.bx = clampedX;
        state.lanchaTargetX = null;
      } else {
        state.lanchaTargetX = clampedX;
      }
      state.flashTimer = state.beaconOn ? 0.45 : 0;
      setCaption(t("Bahía de Limón - lancha rumbo al punto", "Limón Bay - launch heading across the bay"));
      renderFrame();
      return;
    }
    activateLandmark("kiosco");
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
  syncCanvasWidth();
  renderFrame();
  scene.classList.add("has-canvas");
}
