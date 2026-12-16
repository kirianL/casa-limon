import { reducedMotion } from "./helpers.js";

const DURATION = 260;

export function initDetails() {
  document.querySelectorAll("details").forEach((details) => {
    if (details.dataset.enhanced === "true") return;
    details.dataset.enhanced = "true";
    const summary = details.querySelector(":scope > summary");
    if (!summary) return;

    const body = document.createElement("div");
    body.className = "details-body";
    const inner = document.createElement("div");
    inner.className = "details-inner";
    while (summary.nextSibling) inner.appendChild(summary.nextSibling);
    body.appendChild(inner);
    details.appendChild(body);
    details.classList.toggle("is-expanded", details.open);

    let timer = 0;
    summary.addEventListener("click", (event) => {
      event.preventDefault();
      window.clearTimeout(timer);
      if (details.classList.contains("is-expanded")) {
        details.classList.remove("is-expanded");
        timer = window.setTimeout(() => {
          details.open = false;
        }, reducedMotion() ? 0 : DURATION);
      } else {
        details.open = true;
        details.classList.remove("is-expanded");
        void body.offsetHeight;
        details.classList.add("is-expanded");
      }
    });
  });
}

export function openDetails(details) {
  if (!details) return;
  if (details.classList.contains("is-expanded")) return;
  details.open = true;
  details.classList.remove("is-expanded");
  const body = details.querySelector(".details-body");
  if (body) void body.offsetHeight;
  details.classList.add("is-expanded");
}
