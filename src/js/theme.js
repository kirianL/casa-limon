import { $ } from "./helpers.js";
import { t } from "./i18n.js";

const KEY = "casa-limon-theme";

export function initTheme() {
  const button = $(".theme-toggle");
  if (!button) return;
  const root = document.documentElement;
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const metas = document.querySelectorAll('meta[name="theme-color"]');
  let suppressRaf = 0;

  const clearSuppress = () => {
    cancelAnimationFrame(suppressRaf);
    suppressRaf = 0;
    delete root.dataset.themeFreeze;
  };

  const withoutTransitions = (fn) => {
    clearSuppress();
    root.dataset.themeFreeze = "true";
    try {
      fn();
      void root.offsetHeight;
    } finally {
      suppressRaf = requestAnimationFrame(() => {
        suppressRaf = requestAnimationFrame(() => {
          delete root.dataset.themeFreeze;
          suppressRaf = 0;
        });
      });
    }
  };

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
      m.setAttribute("content", "#164a2b");
    });
    if (persist) {
      try {
        localStorage.setItem(KEY, theme);
      } catch {
        /* storage can be unavailable; the theme still applies */
      }
    }
  };

  const apply = (theme, persist = false, { suppressTransitions = false } = {}) => {
    if (suppressTransitions) {
      withoutTransitions(() => setTheme(theme, persist));
    } else {
      setTheme(theme, persist);
    }
  };

  apply(root.dataset.theme === "dark" ? "dark" : "light");

  button.addEventListener("click", () => {
    apply(root.dataset.theme === "dark" ? "light" : "dark", true, {
      suppressTransitions: true,
    });
  });

  media.addEventListener("change", (event) => {
    let saved = null;
    try {
      saved = localStorage.getItem(KEY);
    } catch {
      saved = null;
    }
    if (!saved) {
      apply(event.matches ? "dark" : "light", false, { suppressTransitions: true });
    }
  });
}
