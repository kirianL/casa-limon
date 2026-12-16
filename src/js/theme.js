import { $ } from "./helpers.js";

const KEY = "casa-limon-theme";

export function initTheme() {
  const button = $(".theme-toggle");
  if (!button) return;
  const root = document.documentElement;
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const metas = document.querySelectorAll('meta[name="theme-color"]');
  let suppressStyle = null;
  let suppressRaf = 0;

  const clearSuppress = () => {
    cancelAnimationFrame(suppressRaf);
    suppressRaf = 0;
    suppressStyle?.remove();
    suppressStyle = null;
  };

  const withoutTransitions = (fn) => {
    clearSuppress();
    const style = document.createElement("style");
    style.dataset.themeFreeze = "true";
    style.textContent =
      "*:not(.theme-toggle):not(.theme-toggle *),*:not(.theme-toggle):not(.theme-toggle *)::before,*:not(.theme-toggle):not(.theme-toggle *)::after{transition:none!important}";
    document.head.appendChild(style);
    suppressStyle = style;
    try {
      fn();
      void root.offsetHeight;
    } finally {
      suppressRaf = requestAnimationFrame(() => {
        suppressRaf = requestAnimationFrame(() => {
          style.remove();
          if (suppressStyle === style) suppressStyle = null;
          suppressRaf = 0;
        });
      });
    }
  };

  const setTheme = (theme, persist) => {
    root.dataset.theme = theme;
    const dark = theme === "dark";
    button.setAttribute("aria-pressed", String(dark));
    button.setAttribute("aria-label", dark ? "Activar modo claro" : "Activar modo oscuro");
    metas.forEach((m) => {
      m.setAttribute("content", dark ? "#07110b" : "#164a2b");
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
