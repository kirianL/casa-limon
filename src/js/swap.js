import { reducedMotion } from "./helpers.js";
import { loadImage } from "./media.js";

export function createSwap(host, { duration = 0 } = {}) {
  if (!host) return async () => {};
  const layers = [...host.querySelectorAll("img[data-layer]")];
  if (!layers.length) return async () => {};

  if (layers.length === 1) {
    const clone = layers[0].cloneNode(false);
    clone.classList.remove("is-visible", "is-entering");
    clone.alt = "";
    clone.setAttribute("aria-hidden", "true");
    host.appendChild(clone);
    layers.push(clone);
  }

  let front = Math.max(0, layers.findIndex((img) => img.classList.contains("is-visible")));
  let token = 0;
  let swapTimer = 0;
  let activeUrl = layers[front]?.getAttribute("src") || "";

  layers.forEach((img, index) => {
    const visible = index === front;
    img.classList.toggle("is-visible", visible);
    img.classList.remove("is-entering");
    if (!visible) {
      img.alt = "";
      img.setAttribute("aria-hidden", "true");
    } else {
      img.removeAttribute("aria-hidden");
    }
  });

  return async function swap(url, alt = "") {
    if (!url) return;
    if (url === activeUrl) {
      layers[front].alt = alt;
      return;
    }

    const id = ++token;
    window.clearTimeout(swapTimer);

    try {
      await loadImage(url);
    } catch {
      /* fallback assigns src directly if decode check failed */
    }
    if (id !== token) return;

    const back = 1 - front;
    const next = layers[back];
    const current = layers[front];

    if (next.getAttribute("src") !== url) {
      next.src = url;
    }
    next.alt = alt;
    next.removeAttribute("aria-hidden");
    activeUrl = url;

    if (!duration || reducedMotion()) {
      next.classList.remove("is-entering");
      next.classList.add("is-visible");
      current.classList.remove("is-visible", "is-entering");
      current.alt = "";
      current.setAttribute("aria-hidden", "true");
      front = back;
      return;
    }

    next.classList.add("is-entering");
    void next.offsetWidth;
    next.classList.add("is-visible");

    swapTimer = window.setTimeout(() => {
      if (id !== token) return;
      next.classList.remove("is-entering");
      current.classList.remove("is-visible", "is-entering");
      current.alt = "";
      current.setAttribute("aria-hidden", "true");
      front = back;
    }, duration + 40);
  };
}
