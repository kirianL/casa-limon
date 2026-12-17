import { $, $$, formatColones as money, plural, reducedMotion } from "./helpers.js";
import { t } from "./i18n.js";
import {
  LODGING, FOOD, STOP, TRANSPORT, SCENARIOS, budgetBase, budgetStops, tierForStops,
} from "./pricing-data.js";

const fmt = money;

export function initBudget(onChange, initial = null) {
  const panel = $('[data-calc="budget"]');
  if (!panel) return;

  const state = { budget: initial?.b ?? 35000, lodging: initial?.l ?? "hostal" };
  const slider = $("[data-budget-range]", panel);
  const valueEl = $("[data-budget-value]", panel);
  const stopsEl = $("[data-budget-stops]", panel);
  const noteEl = $("[data-budget-note]", panel);
  const calcEl = $("[data-budget-calc]", panel);
  const explainEl = $("[data-budget-explain]", panel);
  const barsNote = $("[data-budget-bars-note]", panel);
  const choices = $$("[data-b-choice]", panel);
  const select = $("[data-b-pick='lodging']", panel);
  const scenarios = $$("[data-scenario]", panel);
  const barButtons = $$("[data-b-lodging]", panel);
  const fleet = $('[data-fleet="budget"]', panel);

  const list = $(".bars", panel);

  const barButton = (key) => $(`[data-b-lodging="${key}"]`, panel);
  let draggingSlider = false;
  let pendingSliderRaf = 0;
  let fleetTimer = 0;

  const setFleetTier = (stops) => {
    const nextTier = String(tierForStops(stops));
    if (fleet.dataset.tier !== nextTier) {
      fleet.dataset.tier = nextTier;
    }
  };

  const collapse = () => {
    barButtons.forEach((button) => {
      button.setAttribute("aria-expanded", "false");
      const difference = button.parentElement.querySelector(".difference");
      if (difference) {
        difference.classList.remove("is-open");
        difference.setAttribute("aria-hidden", "true");
      }
    });
  };

  const expand = (key, previousBase, previousStops) => {
    const button = barButton(key);
    if (!button) return;
    const base = budgetBase(key);
    const stops = budgetStops(state.budget, key);
    const delta = stops - previousStops;
    const difference = button.parentElement.querySelector(".difference");
    if (!difference) return;
    const stopOne = t("parada", "stop");
    const stopMany = t("paradas", "stops");
    const strong = document.createElement("strong");
    strong.textContent =
      delta === 0
        ? t("Sin cambio", "No change")
        : delta > 0
          ? `+${plural(delta, stopOne, stopMany)}`
          : t(`${plural(-delta, stopOne, stopMany)} menos`, `${plural(-delta, stopOne, stopMany)} less`);
    const note = document.createElement("p");
    note.textContent =
      base === previousBase
        ? t(
            `La base sigue en ${fmt(base)}. Con ${fmt(state.budget)} alcanza para ${plural(stops, stopOne, stopMany)}.`,
            `Base stays at ${fmt(base)}. ${fmt(state.budget)} covers ${plural(stops, stopOne, stopMany)}.`
          )
        : t(
            `La base pasa de ${fmt(previousBase)} a ${fmt(base)}. Con ${fmt(state.budget)} alcanza para ${plural(stops, stopOne, stopMany)}.`,
            `Base shifts from ${fmt(previousBase)} to ${fmt(base)}. ${fmt(state.budget)} covers ${plural(stops, stopOne, stopMany)}.`
          );
    const wrapper = document.createElement("div");
    wrapper.append(strong, note);
    difference.replaceChildren(wrapper);
    difference.classList.add("is-open");
    difference.setAttribute("aria-hidden", "false");
    button.setAttribute("aria-expanded", "true");
  };

  const render = ({ reorder = true, syncFleet = true, syncSlider = true } = {}) => {
    const lodging = LODGING[state.lodging];
    const base = budgetBase(state.lodging);
    const stops = budgetStops(state.budget, state.lodging);

    const stopOne = t("parada", "stop");
    const stopMany = t("paradas", "stops");
    const stopsWord = plural(stops, stopOne, stopMany);

    if (syncSlider) {
      slider.value = String(state.budget);
    }
    valueEl.textContent = fmt(state.budget);
    stopsEl.textContent = stops === 0 ? t("Sin paradas", "No extra stops") : t(`${stopsWord} al día`, `${stopsWord} a day`);
    noteEl.textContent = t(`con ${fmt(state.budget)} por persona`, `at ${fmt(state.budget)} per person`);
    calcEl.textContent = `(${fmt(state.budget)} − ${fmt(lodging.night)} − ${fmt(FOOD)} − ${fmt(TRANSPORT)}) ÷ ${fmt(STOP)} = ${stopsWord}`;
    explainEl.textContent =
      state.budget < base
        ? t(
            `El presupuesto no alcanza la base de ${fmt(base)}; sube el monto o cambia de hospedaje.`,
            `Budget falls short of the ${fmt(base)} daily base; raise the budget or pick a lighter stay.`
          )
        : t(
            `Base de ${lodging.name.toLowerCase()}, comida y transporte: ${fmt(base)}. Cada parada extra cuesta ₡2.500.`,
            `Daily base for ${lodging.name.toLowerCase()}, food, and transit: ${fmt(base)}. Extra stops cost ₡2.500.`
          );

    choices.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.value === state.lodging));
    });
    if (select) select.value = state.lodging;

    scenarios.forEach((button) => {
      const scenario = SCENARIOS.find(
        (item) => item.budget === Number(button.dataset.budget) && item.lodging === button.dataset.lodging
      );
      if (!scenario) return;
      button.setAttribute(
        "aria-pressed",
        String(state.budget === scenario.budget && state.lodging === scenario.lodging)
      );
      const sub = $("span > span", button);
      if (sub) {
        sub.textContent = `${scenario.detail}, ${plural(budgetStops(scenario.budget, scenario.lodging), stopOne, stopMany)}`;
      }
    });

    const items = Object.keys(LODGING).map((key) => ({
      key,
      stops: budgetStops(state.budget, key),
      base: budgetBase(key),
    }));

    if (reorder && list) {
      items.sort((a, b) => b.stops - a.stops || a.base - b.base);
      const rowEls = items.map((item) => barButton(item.key)?.parentElement).filter(Boolean);
      const firstTop = new Map();
      const useFlip = !reducedMotion();
      if (useFlip) {
        rowEls.forEach((li) => firstTop.set(li, li.getBoundingClientRect().top));
      }
      rowEls.forEach((li) => list.appendChild(li));
      if (useFlip) {
        rowEls.forEach((li) => {
          const prev = firstTop.get(li);
          if (prev == null) return;
          const dy = prev - li.getBoundingClientRect().top;
          if (Math.abs(dy) >= 0.5 && typeof li.animate === "function") {
            li.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], {
              duration: 220,
              easing: "cubic-bezier(0.23, 1, 0.32, 1)",
            });
          }
        });
      }
    }

    const max = Math.max(...items.map((item) => item.stops), 1);
    items.forEach((item) => {
      const button = barButton(item.key);
      if (!button) return;
      const rail = $(".bar-rail > span", button);
      rail?.style.setProperty("--w", `${((item.stops / max) * 100).toFixed(1)}%`);
      const value = $(".bar-value", button);
      if (value) value.textContent = plural(item.stops, t("parada", "stop"), t("paradas", "stops"));
      button.classList.toggle("mine", item.key === state.lodging);
    });
    barsNote.textContent = t(
      `Con ${fmt(state.budget)} por persona. Más paradas por día aparecen primero.`,
      `With ${fmt(state.budget)} per person. Most daily stops listed first.`
    );

    window.clearTimeout(fleetTimer);
    if (syncFleet) {
      setFleetTier(stops);
    } else {
      fleetTimer = window.setTimeout(() => {
        setFleetTier(budgetStops(state.budget, state.lodging));
      }, 120);
    }
  };

  slider.addEventListener("pointerdown", () => {
    draggingSlider = true;
    list?.classList.add("is-dragging");
  });

  const endDrag = () => {
    if (!draggingSlider) return;
    draggingSlider = false;
    list?.classList.remove("is-dragging");
    window.cancelAnimationFrame(pendingSliderRaf);
    pendingSliderRaf = 0;
    render({ reorder: true, syncFleet: true, syncSlider: false });
  };

  slider.addEventListener("pointerup", endDrag);
  slider.addEventListener("pointercancel", endDrag);
  slider.addEventListener("change", () => {
    draggingSlider = false;
    list?.classList.remove("is-dragging");
    window.cancelAnimationFrame(pendingSliderRaf);
    pendingSliderRaf = 0;
    render({ reorder: true, syncFleet: true, syncSlider: false });
  });

  slider.addEventListener("input", () => {
    const nextBudget = Number(slider.value);
    if (nextBudget === state.budget) return;
    state.budget = nextBudget;
    collapse();
    if (!draggingSlider) {
      render({ reorder: true, syncFleet: false, syncSlider: false });
      return;
    }
    if (pendingSliderRaf) return;
    pendingSliderRaf = window.requestAnimationFrame(() => {
      pendingSliderRaf = 0;
      render({ reorder: false, syncFleet: false, syncSlider: false });
    });
  });

  choices.forEach((button) => {
    button.addEventListener("click", () => {
      collapse();
      state.lodging = button.dataset.value;
      render();
      onChange?.({ lodging: state.lodging });
    });
  });

  select?.addEventListener("change", () => {
    collapse();
    state.lodging = select.value;
    render();
    onChange?.({ lodging: state.lodging });
  });

  barButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const previousBase = budgetBase(state.lodging);
      const previousStops = budgetStops(state.budget, state.lodging);
      collapse();
      state.lodging = button.dataset.bLodging;
      render();
      expand(state.lodging, previousBase, previousStops);
      onChange?.({ lodging: state.lodging });
    });
  });

  scenarios.forEach((button) => {
    button.addEventListener("click", () => {
      const previousBase = budgetBase(state.lodging);
      const previousStops = budgetStops(state.budget, state.lodging);
      collapse();
      state.budget = Number(button.dataset.budget);
      state.lodging = button.dataset.lodging;
      render();
      expand(state.lodging, previousBase, previousStops);
      onChange?.({ lodging: state.lodging });
    });
  });

  fleet?.addEventListener("click", () => {
    const previousBase = budgetBase(state.lodging);
    const previousStops = budgetStops(state.budget, state.lodging);
    const current = SCENARIOS.findIndex(
      (item) => item.budget === state.budget && item.lodging === state.lodging
    );
    const next = SCENARIOS[(current + 1) % SCENARIOS.length];
    collapse();
    state.budget = next.budget;
    state.lodging = next.lodging;
    render();
    expand(state.lodging, previousBase, previousStops);
    onChange?.({ lodging: state.lodging });
  });

  render();

  return {
    getState: () => ({ lodging: state.lodging }),
    getTrip: () => ({ budget: state.budget, lodging: state.lodging }),
    getSummary: () => {
      const stops = budgetStops(state.budget, state.lodging);
      const stopsWord = plural(stops, t("parada", "stop"), t("paradas", "stops"));
      return {
        mode: "budget",
        summary: t(
          `${fmt(state.budget)} por persona, ${LODGING[state.lodging].name.toLowerCase()}, ${stops === 0 ? "sin paradas extra" : `${stopsWord} al día`}`,
          `${fmt(state.budget)} per person, ${LODGING[state.lodging].name.toLowerCase()}, ${stops === 0 ? "no extra stops" : `${stopsWord} a day`}`
        ),
      };
    },
  };
}
