import { $, clamp } from "./helpers.js";
import { loadImage, onIdle, preload } from "./media.js";

const SPRITES = ["lake-1.png", "lake-2.png", "lake-3.png"];
const MAX_BOATS = 8;

export function initLake() {
  const lake = $(".a-lake");
  if (!lake) return;

  const live = $("[data-lake-live]", lake);
  const hint = $("[data-lake-hint]", lake);
  const boats = [];
  let added = 0;
  let pending = 0;

  onIdle(() => preload(SPRITES.map((sprite) => `/assets/art/${sprite}`)));

  const announce = (message) => {
    if (live) live.textContent = message;
  };

  const addBoat = async (x, y) => {
    if (boats.length + pending >= MAX_BOATS) {
      announce("El agua está llena. Mueve las lanchas con las flechas.");
      return;
    }
    pending += 1;
    const spriteIndex = added % SPRITES.length;
    added += 1;
    const url = `/assets/art/${SPRITES[spriteIndex]}`;
    try {
      await loadImage(url);
    } catch {
      /* proceed with direct src if prefetch failed */
    } finally {
      pending = Math.max(0, pending - 1);
    }
    if (boats.length >= MAX_BOATS) return;

    const boat = document.createElement("img");
    boat.className = "lake-boat";
    boat.alt = "";
    boat.width = 112;
    boat.height = 72;
    boat.src = url;
    boat.style.left = `${x}%`;
    boat.style.top = `${y}%`;
    lake.appendChild(boat);
    boats.push(boat);
    if (hint) hint.textContent = "F: luces";
    announce(`Lancha añadida. ${boats.length} en el agua. Usa las flechas para moverla y F para las luces.`);
  };

  let dragBoat = null;
  let dragId = -1;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragging = false;
  let suppressClick = false;

  lake.addEventListener("pointerdown", (event) => {
    if (!boats.length) return;
    if (event.button !== 0 && event.pointerType === "mouse") return;
    let closest = null;
    let bestDist = 56;
    for (const boat of boats) {
      const r = boat.getBoundingClientRect();
      const d = Math.hypot(event.clientX - (r.left + r.width / 2), event.clientY - (r.top + r.height / 2));
      if (d < bestDist) {
        bestDist = d;
        closest = boat;
      }
    }
    if (!closest) return;
    dragBoat = closest;
    dragId = event.pointerId;
    dragStartX = event.clientX;
    dragStartY = event.clientY;
    dragging = false;
  });

  lake.addEventListener("pointermove", (event) => {
    if (!dragBoat || event.pointerId !== dragId) return;
    const dx = event.clientX - dragStartX;
    const dy = event.clientY - dragStartY;
    if (!dragging) {
      if (Math.abs(dy) > Math.abs(dx) + 4) {
        dragBoat = null;
        return;
      }
      if (Math.abs(dx) < 8) return;
      dragging = true;
      suppressClick = true;
      dragBoat.classList.add("is-dragging");
      lake.setPointerCapture?.(dragId);
    }
    const rect = lake.getBoundingClientRect();
    const x = clamp(((event.clientX - rect.left) / rect.width) * 100, 5, 95);
    dragBoat.style.left = `${x}%`;
  });

  const endBoatDrag = (event) => {
    if (!dragBoat || event.pointerId !== dragId) return;
    dragBoat.classList.remove("is-dragging");
    if (dragging) {
      announce("Lancha reubicada en el puerto.");
      window.setTimeout(() => {
        suppressClick = false;
      }, 40);
    }
    dragBoat = null;
    dragging = false;
  };

  lake.addEventListener("pointerup", endBoatDrag);
  lake.addEventListener("pointercancel", endBoatDrag);

  lake.addEventListener("click", (event) => {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    const rect = lake.getBoundingClientRect();
    const x = clamp(((event.clientX - rect.left) / rect.width) * 100, 5, 95);
    const y = clamp(((event.clientY - rect.top) / rect.height) * 100, 18, 82);
    addBoat(x, y);
  });

  lake.addEventListener("keydown", (event) => {
    const last = boats[boats.length - 1];
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      addBoat(24 + ((boats.length * 11) % 56), 28 + ((boats.length * 13) % 48));
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      if (!last) {
        announce("Añade una lancha primero.");
        return;
      }
      event.preventDefault();
      const direction = event.key === "ArrowLeft" ? -3 : 3;
      const x = clamp(parseFloat(last.style.left) + direction, 5, 95);
      last.style.left = `${x}%`;
      announce(`Lancha movida a la ${direction < 0 ? "izquierda" : "derecha"}.`);
    } else if (event.key === "f" || event.key === "F") {
      event.preventDefault();
      const on = lake.dataset.lit !== "true";
      lake.dataset.lit = String(on);
      if (hint) hint.textContent = on ? "F: apagar" : "F: luces";
      announce(on ? "Luces del puerto encendidas." : "Luces del puerto apagadas.");
    }
  });
}
