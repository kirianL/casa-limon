import { $, $$, formatColones as money, plural } from "./helpers.js";
import {
  LODGING, FOOD, STOP, TRANSPORT, SCENARIOS, budgetBase, budgetStops, tierForStops,
} from "./pricing-data.js";

const fmt = money;

export function initBudget(onChange) {
  const panel = $('[data-calc="budget"]');
  if (!panel) return;

  const state = { budget: 35000, lodging: "hostal" };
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

  const barButton = (key) => $(`[data-b-lodging="${key}"]`, panel);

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
    const strong = document.createElement("strong");
    strong.textContent = delta === 0 ? "Sin cambio" : delta > 0 ? `+${plural(delta, "parada", "paradas")}` : `${plural(-delta, "parada", "paradas")} menos`;
    const note = document.createElement("p");
    note.textContent = base === previousBase
      ? `La base sigue en ${fmt(base)}. Con ${fmt(state.budget)} alcanza para ${plural(stops, "parada", "paradas")}.`
      : `La base pasa de ${fmt(previousBase)} a ${fmt(base)}. Con ${fmt(state.budget)} alcanza para ${plural(stops, "parada", "paradas")}.`;
    const wrapper = document.createElement("div");
    wrapper.append(strong, note);
    difference.replaceChildren(wrapper);
    difference.classList.add("is-open");
    difference.setAttribute("aria-hidden", "false");
    button.setAttribute("aria-expanded", "true");
  };

  const render = () => {
    const lodging = LODGING[state.lodging];
    const base = budgetBase(state.lodging);
    const stops = budgetStops(state.budget, state.lodging);

    slider.value = String(state.budget);
    valueEl.textContent = fmt(state.budget);
    stopsEl.textContent = stops === 0 ? "Sin paradas" : `${plural(stops, "parada", "paradas")} al día`;
    noteEl.textContent = `con ${fmt(state.budget)} por persona`;
    calcEl.textContent = `(${fmt(state.budget)} − ${fmt(lodging.night)} − ${fmt(FOOD)} − ${fmt(TRANSPORT)}) ÷ ${fmt(STOP)} = ${plural(stops, "parada", "paradas")}`;
    explainEl.textContent = state.budget < base
      ? `El presupuesto no alcanza la base de ${fmt(base)}; sube el monto o cambia de hospedaje.`
      : `Base de ${lodging.name.toLowerCase()}, comida y transporte: ${fmt(base)}. Cada parada extra cuesta ₡2.500.`;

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
        sub.textContent = `${scenario.detail}, ${plural(budgetStops(scenario.budget, scenario.lodging), "parada", "paradas")}`;
      }
    });

    const items = Object.keys(LODGING).map((key) => ({
      key,
      stops: budgetStops(state.budget, key),
      base: budgetBase(key),
    }));
    items.sort((a, b) => b.stops - a.stops || a.base - b.base);
    const list = $(".bars", panel);
    items.forEach((item) => {
      const button = barButton(item.key);
      if (button && list) list.appendChild(button.parentElement);
    });
    const max = Math.max(...items.map((item) => item.stops), 1);
    items.forEach((item) => {
      const button = barButton(item.key);
      if (!button) return;
      const rail = $(".bar-rail > span", button);
      rail?.style.setProperty("--w", `${((item.stops / max) * 100).toFixed(1)}%`);
      const value = $(".bar-value", button);
      if (value) value.textContent = plural(item.stops, "parada", "paradas");
      button.classList.toggle("mine", item.key === state.lodging);
    });
    barsNote.textContent = `Con ${fmt(state.budget)} por persona. Más paradas por día aparecen primero.`;
    fleet.dataset.tier = String(tierForStops(stops));
  };

  slider.addEventListener("input", () => {
    collapse();
    state.budget = Number(slider.value);
    render();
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
  };
}
