import { $, reducedMotion } from "./helpers.js";
import { t } from "./i18n.js";

const KEY = "casa-limon-theme";
const SKY_KEY = "casa-limon-sky";
const SKY_ORDER = ["day", "sunset", "night"];
const SKY_CHROME = {
  day: "#0F5E8E",
  sunset: "#1B3F6B",
  night: "#061326",
};

function readInitialSky(root) {
  try {
    const param = new URLSearchParams(window.location.search).get("sky");
    if (SKY_ORDER.includes(param)) return param;
  } catch {
    /* ignore */
  }
  try {
    const saved = localStorage.getItem(SKY_KEY);
    if (SKY_ORDER.includes(saved)) return saved;
  } catch {
    /* ignore */
  }
  return root.dataset.theme === "dark" ? "night" : "day";
}

export function initTheme() {
  const button = $(".theme-toggle");
  if (!button) return;
  const root = document.documentElement;
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const metas = document.querySelectorAll('meta[name="theme-color"]');

  const setSky = (sky, persist) => {
    const safeSky = SKY_ORDER.includes(sky) ? sky : "day";
    const dark = safeSky === "night";
    const theme = dark ? "dark" : "light";
    root.dataset.theme = theme;
    root.dataset.sky = safeSky;
    button.setAttribute("aria-pressed", String(dark));
    button.dataset.sky = safeSky;
    const label =
      safeSky === "day"
        ? t("Cambiar a atardecer", "Switch to sunset")
        : safeSky === "sunset"
          ? t("Cambiar a noche", "Switch to night")
          : t("Cambiar a día", "Switch to day");
    button.setAttribute("aria-label", label);
    button.setAttribute("title", label);
    metas.forEach((m) => {
      m.setAttribute("content", SKY_CHROME[safeSky]);
    });
    if (persist) {
      try {
        localStorage.setItem(KEY, theme);
        localStorage.setItem(SKY_KEY, safeSky);
      } catch {
        /* storage can be unavailable; the theme still applies */
      }
    }
    window.dispatchEvent(new CustomEvent("casa-limon:theme", { detail: { theme, dark, sky: safeSky } }));
  };

  let switchTimer = 0;
  const applySmooth = (sky, persist = false) => {
    // Smoothly crossfade page surfaces/cards alongside the hero canvas's own
    // live sun/moon + sky transition without a frozen View Transition snapshot.
    if (!reducedMotion()) {
      root.classList.add("is-theme-switching");
      window.clearTimeout(switchTimer);
      switchTimer = window.setTimeout(() => {
        root.classList.remove("is-theme-switching");
      }, 620);
    }
    setSky(sky, persist);
  };

  setSky(readInitialSky(root), false);

  button.addEventListener("click", () => {
    const cur = SKY_ORDER.includes(root.dataset.sky) ? root.dataset.sky : "day";
    const next = SKY_ORDER[(SKY_ORDER.indexOf(cur) + 1) % SKY_ORDER.length];
    applySmooth(next, true);
  });

  media.addEventListener("change", (event) => {
    let saved = null;
    try {
      saved = localStorage.getItem(SKY_KEY) || localStorage.getItem(KEY);
    } catch {
      saved = null;
    }
    if (!saved) {
      applySmooth(event.matches ? "night" : "day", false);
    }
  });
}
