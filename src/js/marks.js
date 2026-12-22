// Enhances the 8 cultural field marks with 4-frame animated pixel sprite sheets.
// On hover or keyboard focus, CSS steps cleanly across all 4 frames while keeping
// the original <img> in the DOM as a zero-JS fallback.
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
}
