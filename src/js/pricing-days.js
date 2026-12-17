import { $, $$, formatColones as money, plural } from "./helpers.js";
import { t } from "./i18n.js";
import {
  LODGING, PLACES, RHYTHMS, FOOD, STOP, PRESETS, daysTotal, tierForStops,
} from "./pricing-data.js";

const fmt = money;

export function initDays(onChange, initial = null) {
  const panel = $('[data-calc="days"]');
  if (!panel) return;

  const state = {
    days: initial?.d ?? 3,
    lodging: initial?.l ?? "cabana",
    place: initial?.p ?? "limon",
    rhythm: initial?.r ?? "equilibrado",
  };
  const slider = $("[data-days-range]", panel);
  const daysValue = $("[data-days-value]", panel);
  const totalEl = $("[data-days-total]", panel);
  const totalNote = $("[data-days-total-note]", panel);
  const calc = $("[data-days-calc]", panel);
  const explain = $("[data-days-explain]", panel);
  const head = $("[data-days-head]", panel);
  const presetsNote = $("[data-presets-note]", panel);
  const choices = $$("[data-choice]", panel);
  const picks = $$("[data-pick]", panel);
  const rows = $$("[data-lodging-row]", panel);
  const presetButtons = $$("[data-preset]", panel);
  const fleet = $('[data-fleet="days"]', panel);

  const differenceFor = (button) => button.parentElement.querySelector(".difference");

  const collapse = () => {
    presetButtons.forEach((button) => {
      button.setAttribute("aria-expanded", "false");
      const difference = differenceFor(button);
      if (difference) {
        difference.classList.remove("is-open");
        difference.setAttribute("aria-hidden", "true");
      }
    });
  };

  const expand = (button, previous) => {
    const preset = PRESETS.find((item) => item.key === button.dataset.preset);
    const total = daysTotal({
      days: state.days, lodging: preset.lodging, place: preset.place, rhythm: preset.rhythm,
    });
    const delta = total - previous;
    const difference = differenceFor(button);
    if (!difference) return;
    const strong = document.createElement("strong");
    strong.textContent =
      delta === 0
        ? t("Sin cambio", "No change")
        : delta > 0
          ? `+${fmt(delta)}`
          : t(`${fmt(-delta)} menos`, `${fmt(-delta)} less`);
    const note = document.createElement("p");
    note.textContent = `${preset.why} Total: ${fmt(total)}.`;
    const wrapper = document.createElement("div");
    wrapper.append(strong, note);
    difference.replaceChildren(wrapper);
    difference.classList.add("is-open");
    difference.setAttribute("aria-hidden", "false");
    button.setAttribute("aria-expanded", "true");
  };

  const render = () => {
    const lodging = LODGING[state.lodging];
    const place = PLACES[state.place];
    const rhythm = RHYTHMS[state.rhythm];
    const totalStops = rhythm.stops * state.days;
    const total = daysTotal(state);

    const daysWord = plural(state.days, t("día", "day"), t("días", "days"));
    const stopsWord = plural(totalStops, t("parada", "stop"), t("paradas", "stops"));

    slider.value = String(state.days);
    daysValue.textContent = daysWord;
    totalEl.textContent = fmt(total);
    totalNote.textContent = t(`por ${daysWord} en ${place.name}`, `for ${daysWord} in ${place.name}`);
    calc.textContent = `${fmt(lodging.night)} × ${state.days} + ${fmt(FOOD)} × ${state.days} + ${fmt(STOP)} × ${totalStops} + ${fmt(place.base)} × ${state.days}`;
    explain.textContent = t(
      `${lodging.name} en ${place.name}, ${daysWord} de comida y transporte base, ${stopsWord} a ₡2.500.`,
      `${lodging.name} in ${place.name}, ${daysWord} of food and local transport, ${stopsWord} at ₡2.500.`
    );
    head.textContent = t(`Por ${daysWord}`, `For ${daysWord}`);

    choices.forEach((button) => {
      const group = button.dataset.choice;
      button.setAttribute("aria-pressed", String(state[group] === button.dataset.value));
    });
    picks.forEach((select) => {
      select.value = state[select.dataset.pick];
    });
    rows.forEach((row) => {
      row.setAttribute("aria-pressed", String(row.dataset.lodgingRow === state.lodging));
      const nightTotal = $("[data-night-total]", row);
      if (nightTotal) nightTotal.textContent = fmt(LODGING[row.dataset.lodgingRow].night * state.days);
    });
    fleet.dataset.tier = String(tierForStops(rhythm.stops));

    const totals = PRESETS.map((preset) => ({
      preset,
      total: daysTotal({
        days: state.days, lodging: preset.lodging, place: preset.place, rhythm: preset.rhythm,
      }),
    }));
    const max = Math.max(...totals.map((item) => item.total), 1);
    totals.forEach(({ preset, total: presetTotal }) => {
      const button = presetButtons.find((item) => item.dataset.preset === preset.key);
      if (!button) return;
      const rail = $(".bar-rail > span", button);
      const value = $(".bar-value", button);
      rail?.style.setProperty("--w", `${((presetTotal / max) * 100).toFixed(1)}%`);
      if (value) value.textContent = fmt(presetTotal);
      button.classList.toggle(
        "mine",
        preset.lodging === state.lodging && preset.place === state.place && preset.rhythm === state.rhythm
      );
    });
    presetsNote.textContent = t(
      `Para ${plural(state.days, "día", "días")}, con hospedaje, comida, base y paradas. Primero los más económicos.`,
      `For ${plural(state.days, "day", "days")}, covering stay, food, base transport, and stops. Lowest cost first.`
    );
  };

  slider.addEventListener("input", () => {
    collapse();
    state.days = Number(slider.value);
    render();
  });

  choices.forEach((button) => {
    button.addEventListener("click", () => {
      collapse();
      state[button.dataset.choice] = button.dataset.value;
      render();
      if (button.dataset.choice === "lodging" || button.dataset.choice === "place") {
        onChange?.({ lodging: state.lodging, place: state.place });
      }
    });
  });

  picks.forEach((select) => {
    select.addEventListener("change", () => {
      collapse();
      state[select.dataset.pick] = select.value;
      render();
      if (select.dataset.pick === "lodging" || select.dataset.pick === "place") {
        onChange?.({ lodging: state.lodging, place: state.place });
      }
    });
  });

  rows.forEach((row) => {
    row.addEventListener("click", () => {
      collapse();
      state.lodging = row.dataset.lodgingRow;
      render();
      onChange?.({ lodging: state.lodging, place: state.place });
    });
  });

  fleet?.addEventListener("click", () => {
    collapse();
    const keys = Object.keys(RHYTHMS);
    state.rhythm = keys[(keys.indexOf(state.rhythm) + 1) % keys.length];
    render();
  });

  presetButtons.forEach((button) => {
    button.addEventListener("click", () => {
      if (button.getAttribute("aria-expanded") === "true") {
        collapse();
        return;
      }
      const previous = daysTotal(state);
      collapse();
      const preset = PRESETS.find((item) => item.key === button.dataset.preset);
      state.lodging = preset.lodging;
      state.place = preset.place;
      state.rhythm = preset.rhythm;
      render();
      expand(button, previous);
      onChange?.({ lodging: state.lodging, place: state.place });
    });
  });

  render();

  return {
    getState: () => ({ lodging: state.lodging, place: state.place }),
    getTrip: () => ({
      days: state.days,
      lodging: state.lodging,
      place: state.place,
      rhythm: state.rhythm,
    }),
    getSummary: () => ({
      mode: "days",
      summary: t(
        `${plural(state.days, "día", "días")}, ${LODGING[state.lodging].name.toLowerCase()} en ${PLACES[state.place].name}, ritmo ${RHYTHMS[state.rhythm].name.toLowerCase()}, total ${fmt(daysTotal(state))}`,
        `${plural(state.days, "day", "days")}, ${LODGING[state.lodging].name.toLowerCase()} in ${PLACES[state.place].name}, ${RHYTHMS[state.rhythm].name.toLowerCase()} pace, total ${fmt(daysTotal(state))}`
      ),
    }),
  };
}
