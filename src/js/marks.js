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

  // Gentle mobile/touch ambient loop: plays ONE mark at a time only while #voces is visible
  const hasHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const section = document.getElementById("voces");
  if (hasHover || reducedMotion() || !section || typeof IntersectionObserver !== "function") return;

  let activeIdx = 0;
  let timer = 0;
  let offTimer = 0;

  const stop = () => {
    window.clearInterval(timer);
    window.clearTimeout(offTimer);
    timer = 0;
    offTimer = 0;
    buttons.forEach((b) => b.classList.remove("is-idle-playing"));
  };

  const pulseNext = () => {
    buttons.forEach((b) => b.classList.remove("is-idle-playing"));
    const current = buttons[activeIdx % buttons.length];
    activeIdx = (activeIdx + 1) % buttons.length;
    current.classList.add("is-idle-playing");
    offTimer = window.setTimeout(() => {
      current.classList.remove("is-idle-playing");
    }, 1920);
  };

  const io = new IntersectionObserver(
    (entries) => {
      const visible = entries.some((e) => e.isIntersecting);
      if (visible && !timer) {
        pulseNext();
        timer = window.setInterval(pulseNext, 3200);
      } else if (!visible && timer) {
        stop();
      }
    },
    { threshold: 0.15 }
  );
  io.observe(section);
}
