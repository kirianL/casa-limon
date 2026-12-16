import { $, $$, initTabs } from "./helpers.js";
import { animateHeight } from "./height.js";
import { preload } from "./media.js";
import { initDays } from "./pricing-days.js";
import { initBudget } from "./pricing-budget.js";
import { initStays } from "./stays.js";
import { initFood } from "./food.js";
import { scrollToId } from "./scroll.js";

export function initPricing({ onSelectMapStop, onSyncNotebook } = {}) {
  const daysTab = $("#mode-days");
  const budgetTab = $("#mode-budget");
  const daysPanel = $("#calc-days");
  const budgetPanel = $("#calc-budget");
  const shell = $("[data-calc-shell]");
  if (!daysTab || !budgetTab || !daysPanel || !budgetPanel) return null;

  preload(["/assets/art/fleet-0.png", "/assets/art/fleet-1.png", "/assets/art/fleet-2.png", "/assets/art/fleet-3.png"]);

  const stays = initStays({ onSyncNotebook });
  const food = initFood({ onSelectMapStop, onSyncNotebook });

  const syncDirectories = (state, options) => {
    stays?.sync(state, options);
    if (state?.place) {
      food?.sync({ place: state.place }, options);
    }
  };

  const days = initDays((state) => syncDirectories(state));
  const budget = initBudget((state) => syncDirectories(state));

  const showMode = (isDays) => {
    if (!daysPanel.hidden === isDays) return;
    animateHeight(
      shell,
      () => {
        daysPanel.hidden = !isDays;
        budgetPanel.hidden = isDays;
      },
      { duration: 280 }
    );
    syncDirectories(isDays ? days?.getState() : budget?.getState(), { animate: false });
  };

  initTabs(daysTab.closest("[role='tablist']"), (tab) => {
    showMode(tab.id === "mode-days");
  });

  syncDirectories(days?.getState(), { animate: false });

  $("[data-goto-days]")?.addEventListener("click", (event) => {
    event.preventDefault();
    daysTab.click();
    scrollToId("hospedajes");
  });

  const fieldTabStays = $("#field-tab-stays");
  const fieldTabFood = $("#field-tab-food");
  const fieldStaysPanel = $("#directorio-hospedajes");
  const fieldFoodPanel = $("#directorio-comida");
  const fieldPanels = $("[data-field-panels]");

  const showDirectoryTab = (isStays, { animate = true } = {}) => {
    if (!fieldStaysPanel || !fieldFoodPanel) return;
    if (!fieldStaysPanel.hidden === isStays) return;

    const toggle = () => {
      fieldStaysPanel.hidden = !isStays;
      fieldFoodPanel.hidden = isStays;
      fieldTabStays?.setAttribute("aria-selected", String(isStays));
      if (fieldTabStays) fieldTabStays.tabIndex = isStays ? 0 : -1;
      fieldTabFood?.setAttribute("aria-selected", String(!isStays));
      if (fieldTabFood) fieldTabFood.tabIndex = isStays ? -1 : 0;
    };

    if (animate && fieldPanels) {
      animateHeight(fieldPanels, toggle, { duration: 260 });
    } else {
      toggle();
    }
  };

  const directoryTablist = fieldTabStays?.closest("[role='tablist']");
  if (directoryTablist) {
    initTabs(directoryTablist, (tab) => {
      showDirectoryTab(tab.id === "field-tab-stays", { animate: true });
    });
  }

  const openFoodTab = (zone = null) => {
    if (zone) food?.sync({ place: zone }, { animate: false });
    showDirectoryTab(false, { animate: false });
    scrollToId("directorio-comida");
  };

  $$("[data-goto-food]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      openFoodTab(link.dataset.zone || null);
    });
  });

  if (window.location.hash === "#directorio-comida") {
    showDirectoryTab(false, { animate: false });
  }

  return {
    stays,
    food,
    days,
    budget,
    openFoodTab,
    getPricingState: () => (!daysPanel.hidden ? days?.getSummary() : budget?.getSummary()),
  };
}
