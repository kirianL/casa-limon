import { reducedMotion } from "./helpers.js";

const cleanups = new WeakMap();

export function animateHeight(el, mutate, { duration = 260 } = {}) {
  if (!el) {
    mutate?.();
    return;
  }

  cleanups.get(el)?.();
  el.style.transition = "none";
  el.style.height = "";
  const from = el.getBoundingClientRect().height;

  mutate?.();

  el.style.height = "auto";
  const to = el.getBoundingClientRect().height;

  if (reducedMotion() || Math.abs(to - from) < 1) {
    el.style.height = "";
    el.style.overflow = "";
    el.style.transition = "";
    return;
  }

  el.style.height = `${from}px`;
  el.style.overflow = "clip";
  void el.offsetHeight;

  let done = false;
  let timer = 0;

  const finish = () => {
    if (done) return;
    done = true;
    window.clearTimeout(timer);
    el.removeEventListener("transitionend", onEnd);
    cleanups.delete(el);
    el.style.height = "";
    el.style.overflow = "";
    el.style.transition = "";
  };

  const onEnd = (event) => {
    if (event.target === el && event.propertyName === "height") {
      finish();
    }
  };

  cleanups.set(el, finish);
  el.addEventListener("transitionend", onEnd);
  el.style.transition = `height ${duration}ms var(--ease-out)`;
  el.style.height = `${to}px`;
  timer = window.setTimeout(finish, duration + 80);
}

export function reconcileList(listEl, items, { keyOf, create, update, animate = true } = {}) {
  if (!listEl) return;

  const existing = new Map();
  const firstTop = new Map();

  [...listEl.children].forEach((child) => {
    const key = child.dataset.key;
    if (key) existing.set(key, child);
    if (animate && !reducedMotion()) {
      firstTop.set(child, child.getBoundingClientRect().top);
    }
  });

  const fragment = document.createDocumentFragment();
  const touched = [];

  for (const item of items) {
    const key = String(keyOf(item));
    let row = existing.get(key);
    if (row) {
      existing.delete(key);
      update?.(row, item);
      touched.push(row);
    } else {
      row = create(item);
      row.dataset.key = key;
      touched.push(row);
    }
    fragment.appendChild(row);
  }

  listEl.appendChild(fragment);
  existing.forEach((stale) => stale.remove());

  if (!animate || reducedMotion()) return;

  touched.forEach((row) => {
    const prevTop = firstTop.get(row);
    if (prevTop == null) {
      if (typeof row.animate === "function") {
        row.animate(
          [
            { opacity: 0.72, transform: "translateY(3px)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 180, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
        );
      }
      return;
    }
    const nextTop = row.getBoundingClientRect().top;
    const dy = prevTop - nextTop;
    if (Math.abs(dy) >= 0.5 && typeof row.animate === "function") {
      row.animate(
        [{ transform: `translateY(${dy}px)` }, { transform: "none" }],
        { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
      );
    }
  });
}
