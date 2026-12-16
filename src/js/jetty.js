import { $ } from "./helpers.js";
import { loadImage, onIdle } from "./media.js";

const LIT_URL = "/assets/art/jetty-lit.png";

export function initJetty() {
  const button = $(".jetty-action");
  if (!button) return;
  const scene = button.closest(".a-flot");

  onIdle(() => loadImage(LIT_URL).catch(() => {}));

  button.addEventListener("click", async () => {
    const on = button.getAttribute("aria-pressed") !== "true";
    button.setAttribute("aria-pressed", String(on));
    if (!on) {
      scene?.classList.remove("is-on");
      return;
    }
    try {
      await loadImage(LIT_URL);
    } catch {
      /* toggle light state even if decode fell back */
    }
    if (button.getAttribute("aria-pressed") === "true") {
      scene?.classList.add("is-on");
    }
  });
}
