import { $, $$ } from "./helpers.js";
import { isEn } from "./i18n.js";
import { preload } from "./media.js";
import { createSwap } from "./swap.js";

const STATES = isEn
  ? [
      {
        a: { label: "4 trades", next: "Light the beacon", alt: "Pixel art of the Limón pier at night with crane, containers, and an unlit lighthouse." },
        b: { label: "5 trades", next: "Dim the beacon", alt: "Pixel art of the Limón pier at night with crane, containers, and the lighthouse beam lit." },
      },
      {
        a: { label: "Slow pot", next: "Light the stove", alt: "Pixel art of a seaside wooden kitchen with a steaming pot simmering on the stove." },
        b: { label: "Table set", next: "Serve the meal", alt: "Pixel art of a seaside wooden kitchen with the table set and hot plates steaming." },
      },
      {
        a: { label: "Tune up", next: "Tune", alt: "Pixel art of a coastal wooden porch with a resting guitar and moonlight on the water." },
        b: { label: "In rhythm", next: "Lower volume", alt: "Pixel art of a coastal wooden porch with guitar strumming and music notes drifting out." },
      },
    ]
  : [
      {
        a: { label: "4 oficios", next: "Sumar el faro", alt: "Gráfica pixelada del muelle de Limón de noche, con grúa, contenedores y un faro apagado." },
        b: { label: "5 oficios", next: "Apagar el faro", alt: "Gráfica pixelada del muelle de Limón de noche, con grúa, contenedores y el faro encendido." },
      },
      {
        a: { label: "Olla lenta", next: "Encender el fogón", alt: "Gráfica pixelada de una cocina de madera junto al mar, con una olla humeando sobre el fogón." },
        b: { label: "Olla lista", next: "Servir la mesa", alt: "Gráfica pixelada de una cocina de madera junto al mar, con la mesa servida y los platos humeando." },
      },
      {
        a: { label: "Afina la guitarra", next: "Afinar", alt: "Gráfica pixelada de un porche frente al mar, con una guitarra apoyada y la luna sobre el agua." },
        b: { label: "En ritmo", next: "Bajar el volumen", alt: "Gráfica pixelada de un porche frente al mar, con la guitarra sonando y notas musicales en el aire." },
      },
    ];

export function initFeatures() {
  const buttons = $$("[data-feature]");
  const urls = [];
  buttons.forEach((button) => {
    const primary = $("img[data-src-a]", button);
    if (primary) urls.push(primary.dataset.srcA, primary.dataset.srcB);
  });
  preload(urls);

  buttons.forEach((button, index) => {
    const data = STATES[index];
    if (!data) return;
    const primary = $("img[data-src-a]", button);
    const state = $(".picture-state", button);
    const next = $(".picture-next", button);
    const windowEl = $(".picture-window", button);
    if (!primary || !windowEl) return;

    const srcA = primary.dataset.srcA;
    const srcB = primary.dataset.srcB;
    const swap = createSwap(windowEl, { duration: 0 });

    button.addEventListener("click", () => {
      const pressed = button.getAttribute("aria-pressed") !== "true";
      button.setAttribute("aria-pressed", String(pressed));
      const info = pressed ? data.b : data.a;
      state.textContent = info.label;
      const first = next.firstChild;
      if (first && first.nodeType === Node.TEXT_NODE) {
        first.nodeValue = `${info.next} `;
      } else {
        next.prepend(document.createTextNode(`${info.next} `));
      }
      swap(pressed ? srcB : srcA, info.alt);
    });
  });
}
