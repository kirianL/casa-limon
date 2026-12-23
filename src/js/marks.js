// Enhances the 8 cultural field marks with 8-frame animated pixel sprite sheets.
// On desktop, hover/focus animates each mark. On touch devices without hover,
// a gentle one-at-a-time cycle brings the visible marks to life without draining CPU.
import { $$, reducedMotion } from "./helpers.js";
import { onIdle, preload } from "./media.js";

export function initMarks() {
  const buttons = $$(".a-mark[data-mark]");
  if (!buttons.length) return;

  const sheets = [];
  for (const btn of buttons) {
    const id = btn.dataset.mark;
    if (!id || btn.dataset.markReady === "true") continue;
    const sheetUrl = `/assets/art/${id}-sheet.png`;
    sheets.push(sheetUrl);

    const sprite = document.createElement("span");
    sprite.className = "a-mark-sprite";
    sprite.setAttribute("aria-hidden", "true");
    sprite.style.setProperty("--mark-sheet", `url("${sheetUrl}")`);

    const img = btn.querySelector("img");
    if (img) img.before(sprite);
    else btn.prepend(sprite);

    btn.dataset.markReady = "true";
    btn.classList.add("is-animated");
  }

  if (sheets.length && !reducedMotion()) {
    onIdle(() => preload(sheets));
  }

  // On mobile/touch devices, loop all 8 cultural marks automatically while #voces is visible.
  const isTouchOrMobile =
    !window.matchMedia("(hover: hover) and (pointer: fine)").matches ||
    window.matchMedia("(max-width: 767px)").matches;
  const section = document.getElementById("voces");
  if (!isTouchOrMobile || reducedMotion() || !section || typeof IntersectionObserver !== "function") return;

  const io = new IntersectionObserver(
    (entries) => {
      const visible = entries.some((e) => e.isIntersecting);
      section.classList.toggle("is-marks-looping", visible);
    },
    { threshold: 0.1 }
  );
  io.observe(section);
}
