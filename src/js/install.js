import { $, $$, copyText, initTabs } from "./helpers.js";
import { isEn, t } from "./i18n.js";
import { rollText } from "./text-roll.js";

const HERO_NOTES = isEn
  ? {
      "tab-muelle": "note: 6:10 a.m. at the Limón pier, coffee and pan bon before the boats depart",
      "tab-cocina": "note: coconut rice and beans on Saturdays, baked patí, and agua de sapo",
      "tab-ritmo": "note: calypso on the porch at dusk, guitar, wooden cajón, and four steps",
    }
  : {
      "tab-muelle": "anota: 6:10 a.m. en el muelle de Limón, café y pan bon antes de las lanchas",
      "tab-cocina": "anota: rice and beans de coco los sábados, patí de fruta y agua de sapo",
      "tab-ritmo": "anota: calipso en el porche al caer la tarde, guitarra, cajón y cuatro pasos",
    };

const CTA_ROUTES = isEn
  ? {
      "cta-tab-bus": "bus 36: Limón to Cahuita (MEPE), 40 min, ₡1.660",
      "cta-tab-auto": "route 36: Limón to Cahuita coastal drive, 40 min, 34 km",
      "cta-tab-bici": "bike: Limón to Moín along the rail path, 20 min, 7 km",
    }
  : {
      "cta-tab-bus": "buseta 36: Limón a Cahuita (MEPE), 40 min, ₡1.660",
      "cta-tab-auto": "ruta 36: Limón a Cahuita por la costa, 40 min, 34 km",
      "cta-tab-bici": "bici: Limón a Moín por la ciclovía del tren, 20 min, 7 km",
    };

function lockCommandHeight(install, notes) {
  const code = $(".a-cmd code", install);
  const note = $("[data-note]", install);
  if (!code || !note) return;

  const measure = () => {
    const saved = note.textContent;
    code.style.minHeight = "";
    let maxHeight = code.getBoundingClientRect().height;
    Object.values(notes).forEach((text) => {
      note.textContent = text;
      const h = code.getBoundingClientRect().height;
      if (h > maxHeight) maxHeight = h;
    });
    note.textContent = saved;
    if (maxHeight > 0) {
      code.style.minHeight = `${Math.ceil(maxHeight)}px`;
    }
  };

  measure();
  if (typeof ResizeObserver === "function") {
    const ro = new ResizeObserver(() => measure());
    ro.observe(code);
  }
  document.fonts?.ready?.then(() => measure());
}

export function initInstall() {
  const heroInstall = $("#tab-muelle")?.closest(".install");
  const ctaInstall = $("#cta-tab-bus")?.closest(".install");
  const live = $("#copy-live");

  const wireTabs = (install, notes) => {
    if (!install) return;
    const tablist = $("[role='tablist']", install);
    if (!tablist) return;
    lockCommandHeight(install, notes);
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
      if (word) rollText(word, t("Copiar", "Copy"), { duration: 220, stagger: 16 });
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
      if (word) rollText(word, ok ? t("Copiado", "Copied") : t("Sin copia", "No copy"), { duration: 220, stagger: 16 });
      if (live) {
        live.textContent = ok
          ? t("Copiado al portapapeles.", "Copied to clipboard.")
          : t("No se pudo copiar. Selecciona el texto y cópialo a mano.", "Could not copy. Select and copy manually.");
      }
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (word) rollText(word, t("Copiar", "Copy"), { duration: 220, stagger: 16 });
        button.dataset.copied = "false";
      }, 2200);
    });
  });
}
