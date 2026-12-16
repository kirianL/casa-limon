import "slot-text/style.css";
import { slotText } from "slot-text";
import { reducedMotion } from "./helpers.js";

const records = new Map();
let listening = false;

const defaults = { duration: 240, stagger: 18 };

function listenForReducedMotion() {
  if (listening) return;
  listening = true;
  window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", (event) => {
    if (!event.matches) return;
    records.forEach((record, element) => {
      record.controller.destroy();
      element.removeAttribute("aria-hidden");
      element.textContent = record.sr.textContent;
      record.sr.remove();
      records.delete(element);
    });
  });
}

export function rollText(element, text, options = {}) {
  if (!element) return;
  listenForReducedMotion();
  if (reducedMotion()) {
    element.textContent = text;
    return;
  }

  let record = records.get(element);
  if (!record) {
    const sr = document.createElement("span");
    sr.className = "sr";
    sr.textContent = element.textContent.trim() || text;
    element.after(sr);
    element.setAttribute("aria-hidden", "true");
    record = {
      sr,
      controller: slotText(element, element.textContent.trim() || text, { ...defaults, ...options }),
    };
    records.set(element, record);
  }

  record.sr.textContent = text;
  record.controller.set(text, { ...defaults, ...options });
}
