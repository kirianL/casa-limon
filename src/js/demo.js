import { $, $$, formatColones, reducedMotion } from "./helpers.js";
import { isEn, t } from "./i18n.js";
import { preload } from "./media.js";
import { createSwap } from "./swap.js";

const STEPS = isEn
  ? [
      {
        status: "07:30 - Limón terminal",
        title: "Catch the early Route 36 bus",
        desc: "Board the Limón to Cahuita (MEPE) bus at the downtown terminal. Sit on the left side for Caribbean sea views most of the way.",
        chips: ["40 min", "₡1.660 one way", "Cash in colones"],
        art: "demo-1.png",
        alt: "Pixel art of a red and white MEPE coastal bus parked at the wooden entrance of Cahuita National Park by the Caribbean blue sea.",
        cost: 1660,
        progress: 33.333,
      },
      {
        status: "10:30 - Punta Cahuita",
        title: "Walk the trail and coral reef",
        desc: "Enter by Playa Blanca (voluntary donation). Follow the flat shaded path past sloths, monkeys, and calm turquoise snorkeling coves.",
        chips: ["2 h 45 min", "Voluntary donation", "Water and hat"],
        art: "demo-2.png",
        alt: "Pixel art split view of Punta Cahuita coral reef underwater with elkhorn coral, snorkel boat, and palm-lined shore.",
        cost: 7900,
        progress: 66.666,
      },
      {
        status: "15:45 - Playa Blanca",
        title: "Rice & beans, sunset, ride back",
        desc: "Slow down for coconut rice and beans near the park entrance, catch the late coastal breeze, and check the last MEPE departure back to Limón.",
        chips: ["2 h 10 min", "₡18.500 day total", "Confirm last bus"],
        art: "demo-3.png",
        alt: "Pixel art of the wooden boardwalk along Playa Blanca in Cahuita at golden hour overlooking the Caribbean sea.",
        cost: 18500,
        progress: 100,
      },
    ]
  : [
      {
        status: "07:30 - Terminal Limón",
        title: "Sale temprano en la Ruta 36",
        desc: "Aborda la buseta Limón a Cahuita (MEPE) en la terminal del centro. Si te sientas a la izquierda ves el mar Caribe en casi todo el trayecto.",
        chips: ["40 min", "₡1.660 por ida", "Efectivo en colones"],
        art: "demo-1.png",
        alt: "Pixel art de una buseta roja y blanca MEPE en la entrada de madera del Parque Nacional Cahuita junto al mar azul caribe.",
        cost: 1660,
        progress: 33.333,
      },
      {
        status: "10:30 - Punta Cahuita",
        title: "Sendero costero y arrecife",
        desc: "Entra por Playa Blanca (donación voluntaria). El sendero plano va bajo sombra entre perezosos, monos y caletas tranquilas para snorkel.",
        chips: ["2 h 45 min", "Donación voluntaria", "Agua y gorra"],
        art: "demo-2.png",
        alt: "Pixel art en corte del arrecife coralino de Punta Cahuita con bote de snorkel, boya roja y costa de palmeras.",
        cost: 7900,
        progress: 66.666,
      },
      {
        status: "15:45 - Playa Blanca",
        title: "Rice & beans, tarde y regreso",
        desc: "Almuerza despacio cerca de la entrada del parque, aprovecha la brisa de la tarde en la playa y confirma en estación la última buseta hacia Limón.",
        chips: ["2 h 10 min", "₡18.500 total día", "Confirmar último bus"],
        art: "demo-3.png",
        alt: "Pixel art de la pasarela de madera de Playa Blanca en Cahuita al atardecer frente al mar Caribe.",
        cost: 18500,
        progress: 100,
      },
    ];

const PLAN_TEXT = isEn
  ? [
      "One day in Cahuita (Casa Limón)",
      "07:30 - MEPE Route 36: Limón to Cahuita (40 min, ₡1.660)",
      "10:30 - Punta Cahuita trail & reef (2 h 45 min, voluntary donation)",
      "15:45 - Playa Blanca, rice & beans and return (total est. ₡18.500)",
    ].join("\n")
  : [
      "Un día en Cahuita (Casa Limón)",
      "07:30 - MEPE Ruta 36: Limón a Cahuita (40 min, ₡1.660)",
      "10:30 - Sendero Punta Cahuita y arrecife (2 h 45 min, donación voluntaria)",
      "15:45 - Playa Blanca, rice & beans y regreso (total aprox. ₡18.500)",
    ].join("\n");

function fadeIn(el) {
  if (!el || reducedMotion() || typeof el.animate !== "function") return;
  el.animate([{ opacity: 0.45 }, { opacity: 1 }], {
    duration: 180,
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
  });
}

export function initDemo() {
  const root = $("[data-demo]");
  if (!root) return;

  const tabs = $$("[data-demo-tab]", root);
  const bodyEl = $(".demo-body", root);
  const titleEl = $("[data-demo-title]", root);
  const descEl = $("[data-demo-desc]", root);
  const chipsEl = $("[data-demo-chips]", root);
  const stateEl = $("[data-demo-state]", root);
  const usageEl = $("[data-demo-usage]", root);
  const progressEl = $("[data-demo-progress]", root);
  const playBtn = $("[data-demo-play]", root);
  const playLabel = playBtn ? $("span", playBtn) : null;
  const playIcon = playBtn ? $("use", playBtn) : null;
  const copyBtn = $("[data-demo-copy]", root);
  const copyLabel = copyBtn ? $("span", copyBtn) : null;
  const picture = $(".demo-picture", root);
  const swapArt = createSwap(picture, { duration: 180 });

  // Crisp 244x76 pixel micro-animation overlay aligned 1:1 with the scene grid
  let fxCanvas = null;
  let fxCtx = null;
  if (picture) {
    fxCanvas = document.createElement("canvas");
    fxCanvas.className = "demo-fx-canvas";
    fxCanvas.width = 244;
    fxCanvas.height = 76;
    fxCanvas.setAttribute("aria-hidden", "true");
    picture.appendChild(fxCanvas);
    fxCtx = fxCanvas.getContext("2d");
    if (fxCtx) fxCtx.imageSmoothingEnabled = false;
  }

  preload(STEPS.map((step) => `/assets/art/${step.art}`));

  let index = 0;
  let timer = 0;
  let playing = false;
  let copyTimer = 0;
  let fxRaf = 0;
  let fxInView = false;

  const drawFx = (nowMs) => {
    if (!fxCtx || !fxCanvas) return;
    const tSec = nowMs / 1000;
    fxCtx.clearRect(0, 0, 244, 76);

    const px = (x, y, col, w = 1, h = 1) => {
      fxCtx.fillStyle = col;
      fxCtx.fillRect(Math.round(x), Math.round(y), w, h);
    };

    if (index === 0) {
      // Scene 1 (MEPE bus): gliding Caribbean seabirds + soft sea glint + subtle headlight shimmer
      const bx1 = (tSec * 7.5 + 30) % 264 - 10;
      const wing1 = Math.sin(tSec * 5.2) > 0;
      px(bx1, 14 + Math.sin(tSec * 1.4) * 1.2, "#FFFFFF");
      px(bx1 - 1, 14 + Math.sin(tSec * 1.4) * 1.2 + (wing1 ? -1 : 1), "#D8F5FA");
      px(bx1 + 1, 14 + Math.sin(tSec * 1.4) * 1.2 + (wing1 ? -1 : 1), "#D8F5FA");

      const bx2 = (tSec * 5.2 + 160) % 264 - 10;
      const wing2 = Math.sin(tSec * 4.4 + 1.5) > 0;
      px(bx2, 9 + Math.cos(tSec * 1.1) * 1.0, "#FFFFFF");
      px(bx2 - 1, 9 + Math.cos(tSec * 1.1) * 1.0 + (wing2 ? -1 : 1), "#D8F5FA");
      px(bx2 + 1, 9 + Math.cos(tSec * 1.1) * 1.0 + (wing2 ? -1 : 1), "#D8F5FA");

      for (let i = 0; i < 4; i++) {
        const s = (tSec * 3.0 + i * 19) % 72;
        if (Math.sin(tSec * 2.2 + i * 1.7) > 0.1) {
          px(140 + s, 56 + (i % 3) * 3, "#FFFFFF", 2, 1);
        }
      }
      if (Math.sin(tSec * 1.8) > -0.2) {
        px(124, 61, "#FFF6DE", 2, 1);
        px(110, 62, "#FFE6A0", 1, 1);
      }
    } else if (index === 1) {
      // Scene 2 (Punta Cahuita reef): rising bubbles + waterline shimmer + drifting fish
      const bubbleCols = [34, 58, 86, 128, 162, 198, 224];
      for (let i = 0; i < bubbleCols.length; i++) {
        const cycle = (tSec * (5 + (i % 3) * 1.8) + i * 11) % 40;
        const bx = bubbleCols[i] + Math.round(Math.sin(tSec * 2.3 + i) * 1.2);
        const by = 72 - cycle;
        if (by > 31 && by < 74) {
          px(bx, by, cycle % 2 < 1 ? "#FFFFFF" : "#A8E6F4");
        }
      }
      for (let i = 0; i < 5; i++) {
        const wx = 12 + ((i * 47 + Math.floor(tSec * 6) * 5) % 218);
        px(wx, 29 + (i % 2), "#D8F5FA", 2, 1);
      }
      const fx = (tSec * 11 + 40) % 268 - 12;
      const fy = 47 + Math.round(Math.sin(tSec * 2.1) * 1.5);
      px(fx, fy, "#F6C453", 3, 2);
      px(fx + 3, fy, "#FFF6DE");
      px(fx - 1, fy + (Math.sin(tSec * 8) > 0 ? 0 : 1), "#F3AE4B");
    } else {
      // Scene 3 (Playa Blanca boardwalk): golden sunset ripples + warm fireflies
      for (let i = 0; i < 6; i++) {
        const phase = Math.sin(tSec * 1.9 + i * 1.4);
        if (phase > 0.15) {
          const sx = 126 + ((i * 19 + Math.floor(tSec * 2)) % 82);
          const sy = 42 + (i % 4) * 5;
          px(sx, sy, phase > 0.6 ? "#FFF6DE" : "#FFE6A0", 2 + (i % 2), 1);
        }
      }
      for (let i = 0; i < 4; i++) {
        const fx = 28 + i * 44 + Math.sin(tSec * 0.9 + i * 2.1) * 8;
        const fy = 52 + Math.cos(tSec * 1.2 + i * 1.7) * 5;
        if (Math.sin(tSec * 2.6 + i * 1.9) > 0.25) {
          px(fx, fy, "#FFE6A0");
        }
      }
    }
  };

  const syncFxLoop = () => {
    const active = fxInView && !document.hidden && !reducedMotion() && Boolean(fxCtx);
    if (active && !fxRaf) {
      const tick = (now) => {
        if (!fxInView || document.hidden || reducedMotion()) {
          fxRaf = 0;
          return;
        }
        drawFx(now);
        fxRaf = requestAnimationFrame(tick);
      };
      fxRaf = requestAnimationFrame(tick);
    } else if (!active && fxRaf) {
      cancelAnimationFrame(fxRaf);
      fxRaf = 0;
    }
    if (!active && fxCtx) fxCtx.clearRect(0, 0, 244, 76);
  };

  if (typeof IntersectionObserver === "function") {
    const io = new IntersectionObserver(
      (entries) => {
        fxInView = entries.some((e) => e.isIntersecting);
        syncFxLoop();
      },
      { threshold: 0.05 }
    );
    io.observe(root);
  } else {
    fxInView = true;
    syncFxLoop();
  }
  document.addEventListener("visibilitychange", syncFxLoop);

  const stopPlay = () => {
    playing = false;
    window.clearInterval(timer);
    timer = 0;
    if (playIcon) playIcon.setAttribute("href", "#i-play");
    if (playLabel) playLabel.textContent = t("Recorrer el día", "Play the day");
  };

  const renderStep = (i, animate = true) => {
    index = ((i % STEPS.length) + STEPS.length) % STEPS.length;
    const step = STEPS[index];

    tabs.forEach((tab, idx) => {
      tab.setAttribute("aria-selected", String(idx === index));
    });

    swapArt(`/assets/art/${step.art}`, step.alt);

    if (titleEl) titleEl.textContent = step.title;
    if (descEl) descEl.textContent = step.desc;
    if (chipsEl) chipsEl.innerHTML = step.chips.map((c) => `<li>${c}</li>`).join("");
    if (stateEl) stateEl.textContent = step.status;
    if (usageEl) {
      usageEl.textContent =
        index === STEPS.length - 1
          ? t(`${formatColones(step.cost)} total`, `${formatColones(step.cost)} total`)
          : t(`${formatColones(step.cost)} acumulado`, `${formatColones(step.cost)} so far`);
    }
    if (progressEl) {
      progressEl.style.width = `${step.progress}%`;
    }
    if (animate) {
      fadeIn(bodyEl);
      fadeIn(stateEl);
    }
  };

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      stopPlay();
      renderStep(Number(tab.dataset.demoTab || 0));
    });
  });

  if (playBtn) {
    playBtn.addEventListener("click", () => {
      if (playing) {
        stopPlay();
        return;
      }
      if (reducedMotion()) {
        renderStep((index + 1) % STEPS.length, false);
        return;
      }
      playing = true;
      if (playIcon) playIcon.setAttribute("href", "#i-pause");
      if (playLabel) playLabel.textContent = t("Pausar", "Pause");
      if (index === STEPS.length - 1) renderStep(0);
      timer = window.setInterval(() => {
        if (index < STEPS.length - 1) {
          renderStep(index + 1);
        } else {
          stopPlay();
        }
      }, 2800);
    });
  }

  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(PLAN_TEXT);
      } catch {
        /* ignore clipboard rejection */
      }
      copyBtn.classList.add("is-copied");
      if (copyLabel) copyLabel.textContent = t("Copiado", "Copied");
      window.clearTimeout(copyTimer);
      copyTimer = window.setTimeout(() => {
        copyBtn.classList.remove("is-copied");
        if (copyLabel) copyLabel.textContent = t("Copiar plan", "Copy plan");
      }, 1800);
    });
  }
}
