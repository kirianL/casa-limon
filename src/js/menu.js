import { $, reducedMotion } from "./helpers.js";
import { t } from "./i18n.js";

const CLOSE_MS = 200;

export function initMenu() {
  const trigger = $(".menu-trigger");
  const list = $("#menu-list");
  const hero = $(".hero");
  const copy = $(".a-hero-copy");
  if (!trigger || !list) return;

  let closeTimer = 0;
  let openRaf = 0;

  const setOpen = (open, { immediate = false } = {}) => {
    window.clearTimeout(closeTimer);
    window.cancelAnimationFrame(openRaf);
    trigger.setAttribute("aria-expanded", String(open));
    trigger.setAttribute("aria-label", open ? t("Cerrar menú", "Close menu") : t("Abrir menú", "Open menu"));
    hero?.classList.toggle("is-menu-open", open);
    if (copy) copy.inert = open;

    if (open) {
      list.hidden = false;
      if (reducedMotion()) {
        list.classList.add("is-open");
      } else {
        openRaf = window.requestAnimationFrame(() => {
          list.classList.add("is-open");
        });
      }
      return;
    }

    list.classList.remove("is-open");
    if (immediate || reducedMotion() || list.hidden) {
      list.hidden = true;
      return;
    }
    closeTimer = window.setTimeout(() => {
      list.hidden = true;
    }, CLOSE_MS);
  };

  trigger.addEventListener("click", () => {
    setOpen(trigger.getAttribute("aria-expanded") !== "true");
  });

  list.addEventListener("click", (event) => {
    if (event.target.closest("a")) setOpen(false, { immediate: true });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && trigger.getAttribute("aria-expanded") === "true") {
      setOpen(false);
      trigger.focus();
    }
  });

  const wide = window.matchMedia("(min-width: 768px)");
  wide.addEventListener("change", (event) => {
    if (event.matches) setOpen(false, { immediate: true });
  });
}
