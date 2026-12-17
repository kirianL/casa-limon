import { $, $$, copyText, initTabs } from "./helpers.js";
import { isEn, t } from "./i18n.js";
import { rollText } from "./text-roll.js";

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

const CRC = "\u20A1";
const SVG_NS = "http://www.w3.org/2000/svg";

/* The bitmap face has no colon sign, so that one mark is drawn from the sprite
   sheet. The character itself stays in an .sr span: the panel still reads and
   copies as plain text, while the visible glyph sits on the same pixel grid as
   the letters around it. */
function renderNote(note, text) {
  if (!note) return;
  if (!text.includes(CRC)) {
    note.textContent = text;
    return;
  }
  const parts = text.split(CRC);
  const nodes = [];
  parts.forEach((part, index) => {
    if (index > 0) {
      const svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("class", "px-crc");
      svg.setAttribute("aria-hidden", "true");
      const use = document.createElementNS(SVG_NS, "use");
      use.setAttribute("href", "#px-crc");
      svg.append(use);
      const mark = document.createElement("span");
      mark.className = "sr";
      mark.textContent = CRC;
      nodes.push(svg, mark);
    }
    if (part) nodes.push(document.createTextNode(part));
  });
  note.replaceChildren(...nodes);
}

function lockCommandHeight(install, notes) {
  const code = $(".a-cmd code", install);
  const note = $("[data-note]", install);
  if (!code || !note) return;

  /* The bitmap face wraps differently from the smooth one, so the tallest of the
     routes is measured once per width and pinned as min-height. Height changes
     (including the min-height write below) do not need a new pass: only a new
     available width, or a font that has just loaded, can change the wrapping. */
  let lastWidth = 0;

  const measure = () => {
    const width = Math.round(code.clientWidth);
    if (width === lastWidth) return;
    lastWidth = width;
    const saved = note.textContent;
    code.style.minHeight = "";
    let maxHeight = code.getBoundingClientRect().height;
    Object.values(notes).forEach((text) => {
      renderNote(note, text);
      const h = code.getBoundingClientRect().height;
      if (h > maxHeight) maxHeight = h;
    });
    renderNote(note, saved);
    if (maxHeight > 0) {
      code.style.minHeight = `${Math.ceil(maxHeight)}px`;
    }
  };

  const remeasure = () => {
    lastWidth = 0;
    measure();
  };

  measure();
  if (typeof ResizeObserver === "function") {
    const ro = new ResizeObserver(() => measure());
    ro.observe(code);
  }
  document.fonts?.ready?.then(remeasure);
}

export function initInstall() {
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
        renderNote(note, text);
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
