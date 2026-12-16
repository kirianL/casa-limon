import { $$, copyText } from "./helpers.js";
import { t } from "./i18n.js";
import { formatCompactTime } from "./race-routes.js";

const STORAGE_KEY = "casa-limon-notebook";

const emptyState = () => ({ stops: [], stays: [], food: [] });

const normalizeKind = (raw) => {
  if (raw === "stop" || raw === "stops") return "stops";
  if (raw === "stay" || raw === "stays") return "stays";
  if (raw === "food") return "food";
  return null;
};

function readStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw);
    return {
      stops: Array.isArray(parsed?.stops) ? parsed.stops : [],
      stays: Array.isArray(parsed?.stays) ? parsed.stays : [],
      food: Array.isArray(parsed?.food) ? parsed.food : [],
    };
  } catch {
    return emptyState();
  }
}

function writeStorage(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore storage failures */
  }
}

export function initNotebook({ getOriginState, getPricingState, dialogs } = {}) {
  let state = readStorage();
  const live = document.getElementById("copy-live");
  let activeBody = null;

  const totalCount = () => state.stops.length + state.stays.length + state.food.length;

  const isSaved = (kind, id) => {
    const k = normalizeKind(kind);
    if (!k || !id) return false;
    return state[k].some((entry) => entry.id === id);
  };

  const syncCounts = () => {
    const count = totalCount();
    $$("[data-notebook-count]").forEach((el) => {
      el.textContent = `(${count})`;
    });
  };

  const syncButtons = (root = document) => {
    syncCounts();
    $$("[data-notebook-toggle]", root).forEach((button) => {
      const kind = normalizeKind(button.dataset.nbKind);
      const id = button.dataset.nbId;
      if (!kind || !id) return;
      const saved = isSaved(kind, id);
      button.setAttribute("aria-pressed", String(saved));
      const idleLabel = button.dataset.nbIdle || t("Anotar", "Save");
      const savedLabel = button.dataset.nbSaved || t("Anotado", "Saved");
      button.textContent = saved ? savedLabel : idleLabel;
    });
  };

  const toggleItem = ({ kind, id, label, detail = "" }) => {
    const k = normalizeKind(kind);
    if (!k || !id || !label) return false;
    const idx = state[k].findIndex((entry) => entry.id === id);
    let added = false;
    if (idx >= 0) {
      state[k].splice(idx, 1);
    } else {
      state[k].push({ id, label, detail });
      added = true;
    }
    writeStorage(state);
    syncButtons(document);
    if (live) {
      live.textContent = added
        ? t(`${label} agregado a tu cuaderno.`, `${label} saved to your notebook.`)
        : t(`${label} quitado de tu cuaderno.`, `${label} removed from your notebook.`);
    }
    return added;
  };

  const removeItem = (kind, id) => {
    const k = normalizeKind(kind);
    if (!k || !id) return;
    state[k] = state[k].filter((entry) => entry.id !== id);
    writeStorage(state);
    syncButtons(document);
  };

  const clearAll = () => {
    state = emptyState();
    writeStorage(state);
    syncButtons(document);
  };

  const buildPlainText = () => {
    const originState = getOriginState?.();
    const pricingState = getPricingState?.();
    const originName = originState?.origin?.name || t("Limón centro", "Limón town");
    const times = originState?.times || {};

    const lines = [
      t("CASA LIMÓN, CUADERNO DE VIAJE", "CASA LIMÓN, TRIP NOTEBOOK"),
      t("Edición 2026-12-16", "Edition 2026-12-16"),
      "",
      t(`Salida: ${originName}`, `Origin: ${originName}`),
    ];

    if (pricingState?.summary) {
      lines.push(t(`Presupuesto: ${pricingState.summary}`, `Budget: ${pricingState.summary}`));
    }

    if (state.stops.length) {
      const stopParts = state.stops.map((item) => {
        const mins = times[item.id];
        if (typeof mins === "number") {
          return mins === 0
            ? `${item.label} (${t("salida", "origin")})`
            : `${item.label} (${formatCompactTime(mins)})`;
        }
        return item.label;
      });
      lines.push(t(`Paradas anotadas: ${stopParts.join(", ")}`, `Saved stops: ${stopParts.join(", ")}`));
    }

    if (state.stays.length) {
      lines.push(
        t(
          `Hospedajes: ${state.stays.map((item) => (item.detail ? `${item.label} (${item.detail})` : item.label)).join(", ")}`,
          `Stays: ${state.stays.map((item) => (item.detail ? `${item.label} (${item.detail})` : item.label)).join(", ")}`
        )
      );
    }

    if (state.food.length) {
      lines.push(
        t(
          `Dónde comer: ${state.food.map((item) => (item.detail ? `${item.label} (${item.detail})` : item.label)).join(", ")}`,
          `Where to eat: ${state.food.map((item) => (item.detail ? `${item.label} (${item.detail})` : item.label)).join(", ")}`
        )
      );
    }

    lines.push(
      "",
      t(
        "Referencia de bus: Limón a Cahuita ₡1.660, Limón a Puerto Viejo ₡2.460 (MEPE, Ruta 36). Confirma horarios en terminal.",
        "Bus reference: Limón to Cahuita ₡1.660, Limón to Puerto Viejo ₡2.460 (MEPE, Route 36). Confirm schedules at the terminal."
      )
    );

    return lines.join("\n");
  };

  const renderDialogBody = (container) => {
    activeBody = container;
    const total = totalCount();
    const fragment = document.createDocumentFragment();

    if (total > 0) {
      const list = document.createElement("ul");
      list.className = "notebook-items";
      const groups = [
        { kind: "stops", label: t("Parada", "Stop"), items: state.stops },
        { kind: "stays", label: t("Hospedaje", "Stay"), items: state.stays },
        { kind: "food", label: t("Comida", "Food"), items: state.food },
      ];
      groups.forEach((group) => {
        group.items.forEach((item) => {
          const li = document.createElement("li");
          li.className = "notebook-item";

          const info = document.createElement("div");
          info.className = "notebook-item-text";
          const strong = document.createElement("strong");
          strong.textContent = item.label;
          const span = document.createElement("span");
          span.textContent = item.detail ? `${group.label}, ${item.detail}` : group.label;
          info.append(strong, span);

          const removeBtn = document.createElement("button");
          removeBtn.type = "button";
          removeBtn.className = "text-button";
          removeBtn.textContent = t("Quitar", "Remove");
          removeBtn.addEventListener("click", () => {
            removeItem(group.kind, item.id);
            renderDialogBody(container);
          });

          li.append(info, removeBtn);
          list.appendChild(li);
        });
      });
      fragment.appendChild(list);
    } else {
      const hint = document.createElement("p");
      hint.className = "manual-note";
      hint.textContent = t(
        "Usa «Anotar» en el mapa, hospedajes o comidas para armar tu lista. Tu salida y presupuesto actual ya quedan listos abajo.",
        'Use "Save" on any map stop, stay, or food listing to build your shortlist. Your current origin and budget are ready below.'
      );
      fragment.appendChild(hint);
    }

    const preview = document.createElement("pre");
    preview.className = "notebook-preview";
    preview.textContent = buildPlainText();
    fragment.appendChild(preview);

    const actions = document.createElement("div");
    actions.className = "notebook-actions";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "btn";
    copyBtn.dataset.nbCopy = "";
    const iconSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    iconSvg.setAttribute("class", "icon");
    iconSvg.setAttribute("width", "18");
    iconSvg.setAttribute("height", "18");
    iconSvg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", "#i-copy");
    iconSvg.appendChild(use);
    const copyLabel = document.createElement("span");
    copyLabel.textContent = t("Copiar cuaderno", "Copy notebook");
    copyBtn.append(iconSvg, copyLabel);

    let copyTimer = 0;
    copyBtn.addEventListener("click", async () => {
      const ok = await copyText(buildPlainText());
      copyLabel.textContent = ok ? t("Copiado", "Copied") : t("Sin copia", "No copy");
      if (live) {
        live.textContent = ok
          ? t("Cuaderno copiado al portapapeles.", "Notebook copied to clipboard.")
          : t("No se pudo copiar el cuaderno.", "Could not copy notebook.");
      }
      window.clearTimeout(copyTimer);
      copyTimer = window.setTimeout(() => {
        copyLabel.textContent = t("Copiar cuaderno", "Copy notebook");
      }, 2000);
    });

    actions.appendChild(copyBtn);

    if (total > 0) {
      const clearBtn = document.createElement("button");
      clearBtn.type = "button";
      clearBtn.className = "text-button";
      clearBtn.dataset.nbClear = "";
      clearBtn.textContent = t("Limpiar anotaciones", "Clear notes");
      clearBtn.addEventListener("click", () => {
        clearAll();
        renderDialogBody(container);
        if (live) live.textContent = t("Cuaderno limpiado.", "Notebook cleared.");
      });
      actions.appendChild(clearBtn);
    }

    fragment.appendChild(actions);
    container.replaceChildren(fragment);
  };

  const openDialog = (triggerEl = null) => {
    if (!dialogs?.openCustom) return;
    dialogs.openCustom({
      title: t("Tu cuaderno del viaje", "Your trip notebook"),
      triggerEl,
      renderBody: (body) => renderDialogBody(body),
    });
  };

  document.addEventListener("click", (event) => {
    const toggleBtn = event.target.closest("[data-notebook-toggle]");
    if (toggleBtn) {
      toggleItem({
        kind: toggleBtn.dataset.nbKind,
        id: toggleBtn.dataset.nbId,
        label: toggleBtn.dataset.nbLabel,
        detail: toggleBtn.dataset.nbDetail || "",
      });
      if (activeBody && document.getElementById("notes-dialog")?.open && activeBody.closest("#notes-dialog")) {
        /* only re-render if notebook view is currently mounted inside dialog */
        if (activeBody.querySelector(".notebook-preview")) {
          renderDialogBody(activeBody);
        }
      }
      return;
    }

    const openBtn = event.target.closest("[data-notebook-open]");
    if (openBtn) {
      event.preventDefault();
      openDialog(openBtn);
    }
  });

  syncButtons(document);

  return {
    syncButtons,
    openDialog,
    getState: () => state,
  };
}
