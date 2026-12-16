import { $ } from "./helpers.js";

export function initClock() {
  const clock = $("[data-clock]");
  if (!clock) return;

  const formatter = new Intl.DateTimeFormat("es-CR", {
    timeZone: "America/Costa_Rica",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  const tick = () => {
    const now = new Date();
    clock.textContent = formatter.format(now);
    clock.setAttribute("datetime", now.toISOString());
  };

  tick();
  window.setInterval(tick, 30000);
}
