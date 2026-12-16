import { $, $$ } from "./helpers.js";

const STATES = [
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
  $$("[data-feature]").forEach((button, index) => {
    const data = STATES[index];
    if (!data) return;
    const image = $("img", button);
    const state = $(".picture-state", button);
    const next = $(".picture-next", button);
    const windowEl = $(".picture-window", button);

    const preload = new Image();
    preload.src = image.dataset.srcB;

    button.addEventListener("click", () => {
      const pressed = button.getAttribute("aria-pressed") !== "true";
      button.setAttribute("aria-pressed", String(pressed));
      const info = pressed ? data.b : data.a;
      image.src = pressed ? image.dataset.srcB : image.dataset.srcA;
      image.alt = info.alt;
      state.textContent = info.label;
      const first = next.firstChild;
      if (first && first.nodeType === Node.TEXT_NODE) {
        first.nodeValue = `${info.next} `;
      } else {
        next.prepend(document.createTextNode(`${info.next} `));
      }
      windowEl.classList.remove("is-swapping");
      void windowEl.offsetWidth;
      windowEl.classList.add("is-swapping");
      window.setTimeout(() => windowEl.classList.remove("is-swapping"), 360);
    });
  });
}
