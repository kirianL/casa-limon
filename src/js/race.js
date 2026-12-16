import { $, $$, reducedMotion } from "./helpers.js";
import { t } from "./i18n.js";
import { rollText } from "./text-roll.js";
import { STOPS, formatCompactTime } from "./race-routes.js";

const RACE_MS = 12000;
const BASE_ORDER = new Map(STOPS.map((stop, index) => [stop.id, index]));

export function initRace() {
  const section = $("#benchmark");
  if (!section) return null;

  const lanesList = $(".lanes", section);
  const lanes = $$("li", lanesList).map((item, idx) => ({
    id: item.dataset.stop || "",
    name: $(".entrant", item)?.textContent.trim() || "",
    item,
    btn: $(".lane-btn", item),
    el: $(".racer", item),
    rankEl: $(".rank", item),
    finishEl: $(".finish", item),
    lastP: "",
    finish:
      item.dataset.time != null &&
      item.dataset.time !== "" &&
      Number.isFinite(Number(item.dataset.time))
        ? Number(item.dataset.time)
        : 240,
    baseIndex: BASE_ORDER.get(item.dataset.stop || "") ?? idx,
  }));

  const toggle = $(".race-toggle", section);
  const toggleLabel = $("span", toggle);
  const toggleIcon = $("use", toggle);
  const clock = $("[data-race-clock]", section);
  const scrub = $("#race-scrub");
  const headingOrigin = $("[data-race-heading-origin]", section);
  const trackOrigin = $("[data-track-origin]", section);

  let maxMinutes = Math.max(60, ...lanes.map((lane) => lane.finish));
  let elapsed = 0;
  let playing = false;
  let finished = false;
  let started = false;
  let raf = 0;
  let last = 0;
  let lastToggleLabel = t("Ver carrera", "Watch race");
  let lastToggleState = "idle";
  let lastPlaying = false;
  let lastClock = "";
  let lastScrubMax = "";
  let lastScrubVal = "";
  let lastTrackLabel = trackOrigin?.textContent.trim() || t("Desde Limón centro", "From Limón town");
  let prevHighlightId = null;
  let prevSelectedId = $(".lanes li.is-selected", section)?.dataset.stop || null;
  let inView = false;
  let pausedOffscreen = false;
  let flipTimers = [];
  const originListeners = [];
  const hoverListeners = [];
  const selectListeners = [];

  const lanesById = new Map(lanes.map((lane) => [lane.id, lane]));

  const highlightLane = (stopId) => {
    const nextId = stopId || null;
    if (nextId === prevHighlightId) return;
    if (prevHighlightId) {
      lanesById.get(prevHighlightId)?.item.classList.remove("is-highlighted");
    }
    if (nextId) {
      lanesById.get(nextId)?.item.classList.add("is-highlighted");
    }
    prevHighlightId = nextId;
  };

  const selectLane = (stopId) => {
    const nextId = stopId || null;
    if (nextId === prevSelectedId) return;
    if (prevSelectedId) {
      const prev = lanesById.get(prevSelectedId);
      prev?.item.classList.remove("is-selected");
      prev?.btn?.setAttribute("aria-pressed", "false");
    }
    if (nextId) {
      const next = lanesById.get(nextId);
      next?.item.classList.add("is-selected");
      next?.btn?.setAttribute("aria-pressed", "true");
    }
    prevSelectedId = nextId;
  };

  const setToggle = (label, icon, stateName) => {
    if (label !== lastToggleLabel) {
      rollText(toggleLabel, label, { duration: 220, stagger: 14 });
      lastToggleLabel = label;
    }
    if (stateName !== lastToggleState) {
      toggleIcon?.setAttribute("href", `#${icon}`);
      toggle.dataset.state = stateName;
      lastToggleState = stateName;
    }
  };

  const update = () => {
    lanes.forEach((lane) => {
      const progress = lane.finish <= 0 ? 1 : Math.min(elapsed / lane.finish, 1);
      const pStr = progress.toFixed(4);
      if (pStr !== lane.lastP) {
        lane.el.style.setProperty("--p", pStr);
        lane.lastP = pStr;
      }
    });
    const rounded = Math.round(elapsed);
    const clockStr = formatCompactTime(rounded);
    if (clockStr !== lastClock) {
      clock.textContent = clockStr;
      lastClock = clockStr;
    }
    const maxStr = String(maxMinutes);
    if (maxStr !== lastScrubMax) {
      scrub.max = maxStr;
      lastScrubMax = maxStr;
    }
    const valStr = String(rounded);
    if (valStr !== lastScrubVal) {
      scrub.value = valStr;
      lastScrubVal = valStr;
    }
    if (playing !== lastPlaying) {
      lanesList.classList.toggle("is-playing", playing);
      lastPlaying = playing;
    }
    if (playing) setToggle(t("Pausar", "Pause"), "i-pause", "playing");
    else if (finished) setToggle(t("Ver de nuevo", "Watch again"), "i-replay", "finished");
    else if (elapsed > 0) setToggle(t("Reanudar", "Resume"), "i-play", "paused");
    else setToggle(t("Ver carrera", "Watch race"), "i-play", "idle");
  };

  const tick = (now) => {
    if (!last) last = now;
    const delta = Math.min(64, now - last);
    last = now;
    elapsed = Math.min(maxMinutes, elapsed + (delta / RACE_MS) * maxMinutes);
    update();
    if (elapsed >= maxMinutes) {
      playing = false;
      finished = true;
      update();
      return;
    }
    raf = requestAnimationFrame(tick);
  };

  const play = () => {
    if (reducedMotion()) {
      elapsed = maxMinutes;
      finished = true;
      update();
      return;
    }
    if (finished) {
      elapsed = 0;
      finished = false;
    }
    if (playing) return;
    playing = true;
    last = 0;
    update();
    raf = requestAnimationFrame(tick);
  };

  const pause = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    playing = false;
    pausedOffscreen = false;
    update();
  };

  const swapHeading = (text) => {
    if (!headingOrigin || headingOrigin.textContent.trim() === text) return;
    headingOrigin.textContent = text;
    if (reducedMotion()) return;
    headingOrigin.classList.remove("is-swapping");
    void headingOrigin.offsetWidth;
    headingOrigin.classList.add("is-swapping");
  };

  const applyOrigin = (origin, timesById, { animate = true, replay = true, paths = null } = {}) => {
    const useFlip = animate && !reducedMotion();

    flipTimers.forEach((id) => window.clearTimeout(id));
    flipTimers = [];

    const firstTops = new Map();
    if (useFlip) {
      lanes.forEach((lane) => {
        lane.item.style.transition = "";
        lane.item.style.transform = "";
        firstTops.set(lane.item, lane.item.getBoundingClientRect().top);
      });
    }

    lanes.forEach((lane) => {
      const nextTime = timesById[lane.id];
      if (typeof nextTime === "number") {
        lane.finish = nextTime;
      }
      const isOrigin = lane.finish === 0;
      lane.item.dataset.time = String(lane.finish);
      lane.item.classList.toggle("is-origin", isOrigin);
      if (lane.finishEl) {
        lane.finishEl.textContent = formatCompactTime(lane.finish, { isOrigin });
      }
    });

    lanes.sort((a, b) => a.finish - b.finish || a.baseIndex - b.baseIndex);

    let rankNum = 1;
    const listFragment = document.createDocumentFragment();
    lanes.forEach((lane) => {
      if (lane.rankEl) {
        if (lane.finish === 0) {
          const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
          svg.setAttribute("class", "icon origin-pin");
          svg.setAttribute("width", "14");
          svg.setAttribute("height", "14");
          svg.setAttribute("aria-hidden", "true");
          const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
          use.setAttribute("href", "#i-pin");
          svg.appendChild(use);

          const sr = document.createElement("span");
          sr.className = "sr";
          sr.textContent = t("Salida", "Origin");

          lane.rankEl.replaceChildren(svg, sr);
        } else {
          lane.rankEl.textContent = String(rankNum);
          rankNum += 1;
        }
      }
      listFragment.appendChild(lane.item);
    });
    lanesList.appendChild(listFragment);

    if (useFlip) {
      const moved = [];
      lanes.forEach((lane) => {
        const oldTop = firstTops.get(lane.item);
        const newTop = lane.item.getBoundingClientRect().top;
        const dy = oldTop - newTop;
        if (Math.abs(dy) >= 0.5) {
          lane.item.style.transition = "none";
          lane.item.style.transform = `translateY(${dy}px)`;
          moved.push(lane.item);
        }
      });

      if (moved.length) {
        void lanesList.offsetHeight;
        moved.forEach((item) => {
          const cleanup = () => {
            item.style.transition = "";
            item.style.transform = "";
          };
          const onEnd = (event) => {
            if (event.target === item && event.propertyName === "transform") {
              item.removeEventListener("transitionend", onEnd);
              cleanup();
            }
          };
          item.addEventListener("transitionend", onEnd);
          item.style.transition = "transform var(--duration-panel) var(--ease-in-out)";
          item.style.transform = "";
          flipTimers.push(
            window.setTimeout(() => {
              item.removeEventListener("transitionend", onEnd);
              cleanup();
            }, 320)
          );
        });
      }
    }

    swapHeading(origin.heading);

    if (trackOrigin && origin.trackLabel !== lastTrackLabel) {
      rollText(trackOrigin, origin.trackLabel, { rollBy: "word", duration: 220, stagger: 16 });
      lastTrackLabel = origin.trackLabel;
    }

    maxMinutes = Math.max(60, ...lanes.map((lane) => lane.finish));
    scrub.max = String(maxMinutes);

    cancelAnimationFrame(raf);
    playing = false;
    finished = false;
    elapsed = 0;
    started = true;

    if (reducedMotion()) {
      elapsed = maxMinutes;
      finished = true;
      update();
    } else if (replay) {
      play();
    } else {
      update();
    }

    originListeners.forEach((cb) =>
      cb({
        origin,
        times: timesById,
        paths,
        coords: origin.coords || null,
      })
    );
  };

  lanes.forEach((lane) => {
    const target = lane.btn || lane.item;
    target.addEventListener("mouseenter", () => {
      hoverListeners.forEach((cb) => cb(lane.id));
    });
    target.addEventListener("mouseleave", () => {
      hoverListeners.forEach((cb) => cb(null));
    });
    target.addEventListener("focus", () => {
      hoverListeners.forEach((cb) => cb(lane.id));
    });
    target.addEventListener("blur", () => {
      hoverListeners.forEach((cb) => cb(null));
    });
    target.addEventListener("click", () => {
      selectListeners.forEach((cb) => cb(lane.id));
    });
  });

  toggle.addEventListener("click", () => {
    if (playing) pause();
    else play();
  });

  scrub.addEventListener("input", () => {
    cancelAnimationFrame(raf);
    playing = false;
    elapsed = Number(scrub.value);
    finished = elapsed >= maxMinutes;
    update();
  });

  const api = {
    applyOrigin,
    getLanes: () => lanes,
    highlightLane,
    selectLane,
    onOriginChange: (cb) => originListeners.push(cb),
    onLaneHover: (cb) => hoverListeners.push(cb),
    onLaneSelect: (cb) => selectListeners.push(cb),
  };

  update();

  if (reducedMotion()) {
    elapsed = maxMinutes;
    finished = true;
    update();
    return api;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      inView = entry.isIntersecting;
      if (inView) {
        if (!started && entry.intersectionRatio >= 0.15) {
          started = true;
          play();
        } else if (pausedOffscreen && !finished && !playing && !document.hidden) {
          pausedOffscreen = false;
          playing = true;
          last = 0;
          update();
          raf = requestAnimationFrame(tick);
        }
      } else if (playing) {
        cancelAnimationFrame(raf);
        raf = 0;
        playing = false;
        last = 0;
        pausedOffscreen = true;
        update();
      }
    },
    { threshold: [0, 0.15] }
  );
  observer.observe(section);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && playing) {
      cancelAnimationFrame(raf);
      raf = 0;
      playing = false;
      last = 0;
      pausedOffscreen = true;
      update();
    } else if (!document.hidden && pausedOffscreen && inView && !finished && !playing) {
      pausedOffscreen = false;
      playing = true;
      last = 0;
      update();
      raf = requestAnimationFrame(tick);
    }
  });

  return api;
}
