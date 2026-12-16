import { $, formatColones, formatDuration, reducedMotion } from "./helpers.js";
import { rollText } from "./text-roll.js";

const STEPS = [
  {
    title: "Traza tu día en Cahuita",
    command: "ruta Cahuita --desde Limón",
    status: "Listo para salir",
    running: "Saliendo del muelle",
    runningLabel: "Saliendo...",
    art: "demo-1.png",
    alt: "Gráfica pixelada de una buseta roja y blanca esperando en un camino de Cahuita, entre palmas y mar.",
    minutes: 200,
    cost: 7400,
  },
  {
    title: "Camina Punta Cahuita",
    command: "parada Punta Cahuita --snorkel",
    status: "En ruta",
    running: "En ruta",
    runningLabel: "En ruta...",
    art: "demo-2.png",
    alt: "Gráfica pixelada del arrecife de Cahuita visto desde el agua, con peces, corales y un bote.",
    minutes: 365,
    cost: 12900,
  },
  {
    title: "Guarda el día en tu cuaderno",
    command: "cuaderno guardar --día 1",
    status: "Guardando en tu cuaderno",
    running: "Guardando en tu cuaderno",
    runningLabel: "Guardando...",
    art: "demo-3.png",
    alt: "Gráfica pixelada de una pasarela de madera al atardecer sobre el mar, con palmas a los lados.",
    minutes: 495,
    cost: 18500,
  },
];

export function initDemo() {
  const cli = $("[data-demo]");
  if (!cli) return;

  const title = $(".demo-title", cli);
  const command = $("[data-demo-command]", cli);
  const count = $(".demo-count", cli);
  const run = $(".run", cli);
  const runLabel = $("span", run);
  const runIcon = $("use", run);
  const lamp = $(".lamp", cli.closest(".experiment"));
  const state = $("[data-demo-state]");
  const usage = $("[data-demo-usage]");
  const art = $(".demo-art");
  const picture = $(".demo-picture");
  const again = $(".demo-again", cli);

  let index = 0;
  let raf = 0;
  let running = false;
  let finished = false;
  let minutes = 0;
  let cost = 0;
  let finishAnims = [];

  const clearFinishAnims = () => {
    finishAnims.forEach((anim) => anim.cancel());
    finishAnims = [];
  };

  const setIcon = (id) => runIcon?.setAttribute("href", `#${id}`);

  const showArt = (step) => {
    art.src = `/assets/art/${step.art}`;
    art.alt = step.alt;
    picture.classList.remove("is-swapping");
    void picture.offsetWidth;
    picture.classList.add("is-swapping");
  };

  const renderStep = (i) => {
    const step = STEPS[i];
    title.textContent = step.title;
    command.textContent = step.command;
    rollText(count, `Paso ${i + 1} de 3`, { duration: 200, stagger: 12 });
    showArt(step);
    rollText(state, step.status, { rollBy: "word", stagger: 24 });
    lamp.classList.toggle("on", i > 0);
  };

  const finish = () => {
    const step = STEPS[index];
    minutes = step.minutes;
    cost = step.cost;
    usage.textContent = `${formatDuration(minutes)}, ${formatColones(cost)}`;
    running = false;
    run.removeAttribute("aria-disabled");
    if (index < STEPS.length - 1) {
      index += 1;
      renderStep(index);
      rollText(runLabel, "Ejecutar plan", { duration: 200, stagger: 12 });
      setIcon("i-play");
    } else {
      clearFinishAnims();
      finished = true;
      cli.classList.add("finished");
      rollText(state, "Completo", { rollBy: "word", stagger: 24 });
      lamp.classList.add("on");
      title.textContent = "Tu día está guardado.";
      again.hidden = false;
      rollText(runLabel, "Volver a empezar", { duration: 200, stagger: 12 });
      setIcon("i-replay");

      const reduce = reducedMotion();
      const easeOut = "cubic-bezier(0.23, 1, 0.32, 1)";
      if (typeof title.animate === "function") {
        finishAnims.push(
          title.animate(
            reduce
              ? [{ opacity: 0.45 }, { opacity: 1 }]
              : [
                  { opacity: 0, transform: "translateY(4px)" },
                  { opacity: 1, transform: "none" },
                ],
            { duration: reduce ? 120 : 220, easing: reduce ? "ease" : easeOut }
          )
        );
      }
      if (typeof again.animate === "function") {
        finishAnims.push(
          again.animate(
            reduce
              ? [{ opacity: 0.45 }, { opacity: 1 }]
              : [
                  { opacity: 0, transform: "translateY(4px)" },
                  { opacity: 1, transform: "none" },
                ],
            {
              duration: reduce ? 120 : 200,
              delay: reduce ? 0 : 40,
              easing: reduce ? "ease" : easeOut,
              fill: "backwards",
            }
          )
        );
      }
      if (!reduce && typeof lamp?.animate === "function") {
        finishAnims.push(
          lamp.animate(
            [{ transform: "scale(1)" }, { transform: "scale(1.3)" }, { transform: "scale(1)" }],
            { duration: 240, easing: easeOut }
          )
        );
      }
    }
  };

  const start = () => {
    if (running || finished) return;
    const step = STEPS[index];
    running = true;
    run.setAttribute("aria-disabled", "true");
    rollText(runLabel, step.runningLabel, { duration: 200, stagger: 12 });
    setIcon("i-pause");
    lamp.classList.add("on");
    rollText(state, step.running, { rollBy: "word", stagger: 24 });
    const fromMinutes = minutes;
    const fromCost = cost;
    const duration = reducedMotion() ? 0 : 2200;
    if (!duration) {
      finish();
      return;
    }
    const started = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - started) / duration);
      const eased = Math.floor(progress * 12) / 12;
      minutes = fromMinutes + (step.minutes - fromMinutes) * eased;
      cost = fromCost + (step.cost - fromCost) * eased;
      usage.textContent = `${formatDuration(minutes)}, ${formatColones(cost)}`;
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        finish();
      }
    };
    raf = requestAnimationFrame(tick);
  };

  const reset = () => {
    cancelAnimationFrame(raf);
    clearFinishAnims();
    running = false;
    finished = false;
    index = 0;
    minutes = 0;
    cost = 0;
    cli.classList.remove("finished");
    again.hidden = true;
    run.removeAttribute("aria-disabled");
    rollText(runLabel, "Ejecutar plan", { duration: 200, stagger: 12 });
    setIcon("i-play");
    usage.textContent = "0 min, ₡0";
    lamp.classList.remove("on", "off");
    renderStep(0);
    rollText(state, STEPS[0].status, { rollBy: "word", stagger: 24 });
  };

  run.addEventListener("click", () => {
    if (finished) {
      reset();
    } else {
      start();
    }
  });

  again.addEventListener("click", reset);
}
