import { $ } from "./helpers.js";

export function initJetty() {
  const button = $(".jetty-action");
  if (!button) return;
  const scene = button.closest(".a-flot");

  button.addEventListener("click", () => {
    const on = button.getAttribute("aria-pressed") !== "true";
    button.setAttribute("aria-pressed", String(on));
    scene?.classList.toggle("is-on", on);
  });
}
