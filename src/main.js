import "./styles.css";
import { initMenu } from "./js/menu.js";
import { initInstall } from "./js/install.js";
import { initLake } from "./js/lake.js";
import { initFeatures } from "./js/features.js";
import { initDemo } from "./js/demo.js";
import { initRace } from "./js/race.js";
import { initRaceStart } from "./js/race-start.js";
import { initRaceMap } from "./js/race-map.js";
import { initPricing } from "./js/pricing.js";
import { initDialogs } from "./js/dialogs.js";
import { initJetty } from "./js/jetty.js";
import { initClock } from "./js/clock.js";
import { initImages } from "./js/images.js";
import { initSmoothScroll } from "./js/scroll.js";
import { initTheme } from "./js/theme.js";
import { initDetails } from "./js/details.js";
import { onIdle, preload } from "./js/media.js";

initImages();
initSmoothScroll();
initTheme();
initMenu();
initDetails();
initInstall();
initLake();
initFeatures();
initDemo();
const dialogs = initDialogs();
const race = initRace();
const raceStart = initRaceStart(race);
const raceMap = initRaceMap({ race, raceStart, dialogs });
initPricing({ onSelectMapStop: (id) => raceMap?.selectStop(id) });
initJetty();
initClock();

onIdle(() => {
  preload(
    Array.from({ length: 13 }, (_, i) => `/assets/art/racer-${String(i + 1).padStart(2, "0")}.png`)
  );
});
