import { reducedMotion } from "./helpers.js";

let lenis = null;

const finePointer = () => window.matchMedia("(hover: hover) and (pointer: fine)").matches;

export async function initSmoothScroll() {
  if (reducedMotion() || !finePointer()) return;

  const { default: Lenis } = await import("lenis");
  lenis = new Lenis({
    lerp: 0.13,
    smoothWheel: true,
    wheelMultiplier: 1,
    touchMultiplier: 1.2,
  });

  let lastNow = 0;
  let frameClock = 0;

  const frame = (now) => {
    if (!lenis) return;
    if (!document.hidden) {
      if (!lastNow) lastNow = now;
      const dt = Math.min(20, Math.max(0, now - lastNow));
      lastNow = now;
      frameClock += dt || 16.67;
      lenis.raf(frameClock);
    } else {
      lastNow = 0;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) lastNow = 0;
  });

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest("a[href^='#']");
    if (!link || link.classList.contains("skip") || link.target === "_blank") return;
    const hash = link.getAttribute("href");
    if (!hash || hash.length < 2) return;
    const target = document.querySelector(hash);
    if (!target) return;
    event.preventDefault();
    lenis?.scrollTo(target, { duration: 0.65 });
    history.pushState(null, "", hash);
  });

  window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", (event) => {
    if (!event.matches || !lenis) return;
    lenis.destroy();
    lenis = null;
  });
}

export function setScrollLocked(locked) {
  if (!lenis) return;
  if (locked) lenis.stop();
  else lenis.start();
}

export function scrollToId(id) {
  const target = document.getElementById(id);
  if (!target) return;
  if (lenis) {
    lenis.scrollTo(target, { duration: 0.65 });
  } else {
    target.scrollIntoView({
      behavior: reducedMotion() ? "auto" : "smooth",
      block: "start",
    });
  }
}
