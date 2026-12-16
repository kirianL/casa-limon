import { $, initTabs, reducedMotion } from "./helpers.js";
import { initDays } from "./pricing-days.js";
import { initBudget } from "./pricing-budget.js";
import { initStays } from "./stays.js";
import { scrollToId } from "./scroll.js";

export function initPricing() {
  const daysTab = $("#mode-days");
  const budgetTab = $("#mode-budget");
  const daysPanel = $("#calc-days");
  const budgetPanel = $("#calc-budget");
  const shell = $("[data-calc-shell]");
  if (!daysTab || !budgetTab || !daysPanel || !budgetPanel) return;
  let resizeTimer = 0;

  const stays = initStays();
  const days = initDays((state) => stays?.sync(state));
  const budget = initBudget((state) => stays?.sync(state));

  const showMode = (isDays) => {
    if (!daysPanel.hidden === isDays) return;
    if (!shell || reducedMotion()) {
      daysPanel.hidden = !isDays;
      budgetPanel.hidden = isDays;
      stays?.sync(isDays ? days?.getState() : budget?.getState());
      return;
    }
    window.clearTimeout(resizeTimer);
    shell.classList.remove("is-resizing");
    const oldHeight = shell.getBoundingClientRect().height;
    shell.style.height = `${oldHeight}px`;
    void shell.offsetHeight;
    daysPanel.hidden = !isDays;
    budgetPanel.hidden = isDays;
    shell.style.height = "auto";
    const newHeight = shell.getBoundingClientRect().height;
    shell.style.height = `${oldHeight}px`;
    void shell.offsetHeight;
    if (Math.abs(newHeight - oldHeight) < 2) {
      shell.style.height = "";
      stays?.sync(isDays ? days?.getState() : budget?.getState());
      return;
    }
    shell.classList.add("is-resizing");
    shell.style.height = `${newHeight}px`;
    stays?.sync(isDays ? days?.getState() : budget?.getState());
    resizeTimer = window.setTimeout(() => {
      shell.style.height = "";
      shell.classList.remove("is-resizing");
    }, 300);
  };

  initTabs(daysTab.closest("[role='tablist']"), (tab) => {
    showMode(tab.id === "mode-days");
  });

  stays?.sync(days?.getState(), { animate: false });

  $("[data-goto-days]")?.addEventListener("click", (event) => {
    event.preventDefault();
    daysTab.click();
    scrollToId("hospedajes");
  });
}
