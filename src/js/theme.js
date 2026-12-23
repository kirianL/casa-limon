import { $, reducedMotion } from "./helpers.js";
import { t } from "./i18n.js";

const KEY = "casa-limon-theme";

export function initTheme() {
  const button = $(".theme-toggle");
  if (!button) return;
  const root = document.documentElement;
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const metas = document.querySelectorAll('meta[name="theme-color"]');

  const setTheme = (theme, persist) => {
    root.dataset.theme = theme;
    const dark = theme === "dark";
    button.setAttribute("aria-pressed", String(dark));
    button.setAttribute(
      "aria-label",
      dark
        ? t("Activar modo claro", "Switch to light mode")
        : t("Activar modo oscuro", "Switch to dark mode")
    );
    metas.forEach((m) => {
      m.setAttribute("content", dark ? "#061326" : "#0F5E8E");
    });
    if (persist) {
      try {
        localStorage.setItem(KEY, theme);
      } catch {
        /* storage can be unavailable; the theme still applies */
      }
    }
    window.dispatchEvent(new CustomEvent("casa-limon:theme", { detail: { theme, dark } }));
  };

  const applySmooth = (theme, persist = false) => {
    // View Transitions snapshots crop slightly above iOS Safari's floating bottom bar
    // and flash a flat rectangle during the fade, so use it on desktop pointers only.
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const canVT =
      finePointer &&
      typeof document.startViewTransition === "function" &&
      !reducedMotion();
    if (canVT) {
      document.startViewTransition(() => {
        setTheme(theme, persist);
      });
    } else {
      setTheme(theme, persist);
    }
  };

  setTheme(root.dataset.theme === "dark" ? "dark" : "light", false);

  button.addEventListener("click", () => {
    applySmooth(root.dataset.theme === "dark" ? "light" : "dark", true);
  });

  media.addEventListener("change", (event) => {
    let saved = null;
    try {
      saved = localStorage.getItem(KEY);
    } catch {
      saved = null;
    }
    if (!saved) {
      applySmooth(event.matches ? "dark" : "light", false);
    }
  });
}
