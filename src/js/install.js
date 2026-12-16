import { $, $$, copyText, initTabs } from "./helpers.js";
import { rollText } from "./text-roll.js";

const HERO_NOTES = {
  "tab-muelle": "anota: 6:10 a.m. en el muelle de Limón, café y pan bon antes de las lanchas",
  "tab-cocina": "anota: rice and beans de coco los sábados, patí de fruta y agua de sapo",
  "tab-ritmo": "anota: calipso en el porche al caer la tarde, guitarra, cajón y cuatro pasos",
};

const CTA_ROUTES = {
  "cta-tab-bus": "buseta 36: Muelle de Limón a Cahuita, 40 min, ₡1.200",
  "cta-tab-auto": "ruta 36: Limón a Cahuita por la costa, 40 min, 34 km",
  "cta-tab-bici": "bici: Limón a Moín por la ciclovía del tren, 20 min, 7 km",
};

export function initInstall() {
  const heroInstall = $("#tab-muelle")?.closest(".install");
  const ctaInstall = $("#cta-tab-bus")?.closest(".install");
  const live = $("#copy-live");

  const wireTabs = (install, notes) => {
    if (!install) return;
    const tablist = $("[role='tablist']", install);
    if (!tablist) return;
    initTabs(tablist, (tab) => {
      const text = notes[tab.id];
      if (!text) return;
      const command = $(".copy", install);
      const note = $("[data-note]", install);
      const word = $(".copy-word", command);
      if (note) {
        note.textContent = text;
        note.classList.remove("is-swapping");
        void note.offsetWidth;
        note.classList.add("is-swapping");
      }
      if (command) {
        command.dataset.copy = text;
        command.dataset.copied = "false";
      }
      if (word) rollText(word, "Copiar", { duration: 220, stagger: 16 });
      const panel = command?.closest("[role='tabpanel']");
      panel?.setAttribute("aria-labelledby", tab.id);
    });
  };

  wireTabs(heroInstall, HERO_NOTES);
  wireTabs(ctaInstall, CTA_ROUTES);

  $$("[data-copy]").forEach((button) => {
    let timer = 0;
    button.addEventListener("click", async () => {
      const text = button.dataset.copy || "";
      const word = $(".copy-word", button);
      const ok = await copyText(text);
      button.dataset.copied = ok ? "true" : "false";
      if (word) rollText(word, ok ? "Copiado" : "No se pudo copiar", { duration: 220, stagger: 16 });
      if (live) {
        live.textContent = ok
          ? "Copiado al portapapeles."
          : "No se pudo copiar. Selecciona el texto y cópialo a mano.";
      }
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (word) rollText(word, "Copiar", { duration: 220, stagger: 16 });
        button.dataset.copied = "false";
      }, 2200);
    });
  });
}
