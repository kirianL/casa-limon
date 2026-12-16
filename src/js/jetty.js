import { init, Sprite, GameLoop } from "kontra";
import { $, $$ } from "./helpers.js";
import { t } from "./i18n.js";
import { loadImage } from "./media.js";
import {
  JETTY_W,
  JETTY_H,
  HORIZON_Y,
  LANDMARKS,
  COAST_ZONES,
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
  const tourBtn = $('[data-jetty-toggle="tour"]', scene);
  const prevBtn = $('[data-jetty-pan="prev"]', scene);
  const nextBtn = $('[data-jetty-pan="next"]', scene);
  const toggleButtons = $$("[data-jetty-toggle]", scene);
  const panButtons = $$("[data-jetty-pan]", scene);

  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  const { canvas, context } = init(canvasEl);
  context.imageSmoothingEnabled = false;

  const state = {
    canvasW: JETTY_W,
    worldX: 0,
    lit: false,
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
    { x: 52, y: 12, phase: 0.2 },
    { x: 162, y: 16, phase: 1.7 },
    { x: 288, y: 10, phase: 2.9 },
    { x: 432, y: 15, phase: 0.8 },
    { x: 544, y: 11, phase: 3.4 },
    { x: 702, y: 16, phase: 2.1 },
    { x: 836, y: 12, phase: 4.0 },
    { x: 968, y: 18, phase: 1.1 },
    { x: 1094, y: 13, phase: 2.6 },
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
      for (let i = 0; i < 16; i++) {
        const sx = -state.worldX + ((step * 17 + i * 71) % Math.max(120, span - 14));
        const sy = HORIZON_Y + 7 + ((i * 7 + step) % 28);
        painter.hline(sx, sx + 2, sy, i % 2 === 0 ? "tealHi" : "blue4");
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

  const sprites = [starsSprite, firefliesSprite, wavesSprite, lanchaSprite, pelicansSprite];

  const rebuildBackdrops = () => {
    if (state.duskImg) state.offBackdrop = buildWideBackdrop(state.canvasW, state.duskImg);
    if (state.litImg) state.litBackdrop = buildWideBackdrop(state.canvasW, state.litImg);
  };

  const renderFrame = () => {
    context.clearRect(0, 0, state.canvasW, JETTY_H);
    const pan = Math.round(state.cameraPanX);
    if (pan !== 0) {
      context.fillStyle = PAL.ocean;
      context.fillRect(0, 0, state.canvasW, HORIZON_Y);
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
    const boxId = state.hoveredId || state.selectedId;
    if (boxId) {
      const lm = LANDMARKS.find((item) => item.id === boxId);
      if (lm) drawHoverBrackets(painter, lm);
    }
    context.restore();
  };

  const syncCanvasWidth = () => {
    const rect = scene.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const targetW = Math.min(2048, Math.max(JETTY_W, Math.ceil(rect.width / (rect.height / JETTY_H))));
    const resized = targetW !== state.canvasW || !state.offBackdrop;
    state.canvasW = targetW;
    state.worldX = Math.max(0, Math.floor((targetW - JETTY_W) / 2));
    if (resized) {
      canvas.width = targetW;
      canvas.height = JETTY_H;
      context.imageSmoothingEnabled = false;
      painter = createCanvasPainter(context, -state.worldX, targetW - state.worldX, JETTY_H);
      rebuildBackdrops();
    }
    const { maxPan } = getPanBounds();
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
    fps: 30,
    blur: true,
    clearCanvas: false,
    context,
    update(dt) {
      if (state.tourActive && !reducedQuery.matches) {
        const { maxPan } = getPanBounds();
        if (maxPan > 4) {
          state.targetPanX += state.tourDir * dt * 26;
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
    const { scale, offsetX, offsetY } = getPanBounds();
    const vx = (event.clientX - rect.left - offsetX) / scale - state.worldX - state.cameraPanX;
    const vy = (event.clientY - rect.top - offsetY) / scale;
    return { vx, vy };
  };

  // Smooth 1:1 horizontal drag across the 12 landmarks without blocking vertical page scroll
  let drag = null;
  canvas.addEventListener("pointerdown", (event) => {
    if (event.button && event.button !== 0) return;
    const { maxPan, scale } = getPanBounds();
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
        renderFrame();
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
