import "./styles.css";
import { initLangSwitch } from "./js/i18n.js";
import { initMenu } from "./js/menu.js";
import { initInstall } from "./js/install.js";
import { initHeroScene } from "./js/hero-scene.js";
import { initFeatures } from "./js/features.js";
import { initDemo } from "./js/demo.js";
import { initWeather } from "./js/weather.js";
import { initSeason } from "./js/season.js";
import { initRace } from "./js/race.js";
import { initRaceStart } from "./js/race-start.js";
import { initRaceMap } from "./js/race-map.js";
import { initBusMap } from "./js/bus-map.js";
import { initPricing } from "./js/pricing.js";
import { initDialogs } from "./js/dialogs.js";
import { initNotebook } from "./js/notebook.js";
import { initJetty } from "./js/jetty.js";
import { initMarks } from "./js/marks.js";
import { initClock } from "./js/clock.js";
import { initImages } from "./js/images.js";
import { initSmoothScroll } from "./js/scroll.js";
import { initTheme } from "./js/theme.js";
import { initDetails } from "./js/details.js";
import { initMotionIdle } from "./js/motion-idle.js";
import { initPwa } from "./js/pwa.js";
import { onIdle, preload } from "./js/media.js";

initImages();
initSmoothScroll();
initTheme();
initMenu();
initLangSwitch();
initDetails();
initInstall();
initHeroScene();
initFeatures();
initDemo();
initWeather();
initSeason();
const dialogs = initDialogs();
const race = initRace();
const raceStart = initRaceStart(race);
let notebook = null;
const syncNotebook = (root) => notebook?.syncButtons(root);

const raceMap = initRaceMap({ race, raceStart, dialogs, onSyncNotebook: syncNotebook });
initBusMap();
const pricing = initPricing({
  onSelectMapStop: (id) => raceMap?.selectStop(id),
  onSyncNotebook: syncNotebook,
});
notebook = initNotebook({
  getOriginState: () => raceMap?.getOriginState(),
  getPricingState: () => pricing?.getPricingState(),
  dialogs,
});
notebook.syncButtons(document);
initJetty();
initMarks();
initClock();
initMotionIdle();
initPwa();

onIdle(() => {
  preload(
    Array.from({ length: 13 }, (_, i) => `/assets/art/racer-${String(i + 1).padStart(2, "0")}.png`)
  );
});
