import { $, $$ } from "./helpers.js";
import { LANG, isEn, t } from "./i18n.js";

const CACHE_KEY = "casa-limon-weather-v1";
const CACHE_TTL_MS = 10 * 60 * 1000;
const FETCH_TIMEOUT_MS = 7000;

export const WEATHER_ZONES = {
  limon: {
    id: "limon",
    nameEs: "Limón centro",
    nameEn: "Limón town",
    beachEs: "Playa Bonita y Piuta",
    beachEn: "Playa Bonita & Piuta",
    lat: 9.9913,
    lon: -83.0415,
    marineLat: 9.9913,
    marineLon: -83.03,
  },
  cahuita: {
    id: "cahuita",
    nameEs: "Cahuita",
    nameEn: "Cahuita",
    beachEs: "Playa Blanca y arrecife",
    beachEn: "Playa Blanca & reef",
    lat: 9.738,
    lon: -82.8425,
    marineLat: 9.74,
    marineLon: -82.8,
  },
  puerto: {
    id: "puerto",
    nameEs: "Puerto Viejo",
    nameEn: "Puerto Viejo",
    beachEs: "Cocles y Punta Uva",
    beachEn: "Cocles & Punta Uva",
    lat: 9.656,
    lon: -82.755,
    marineLat: 9.67,
    marineLon: -82.7,
  },
};

function describeWmo(code, lang = "es") {
  const en = lang === "en";
  if (code === 0) return en ? "Clear sky" : "Cielo despejado";
  if (code === 1) return en ? "Mostly clear" : "Poco nublado";
  if (code === 2) return en ? "Partly cloudy" : "Parcialmente nublado";
  if (code === 3) return en ? "Overcast" : "Nublado";
  if (code === 45 || code === 48) return en ? "Coastal mist" : "Neblina costera";
  if (code >= 51 && code <= 55) return en ? "Light drizzle" : "Llovizna ligera";
  if (code === 61 || code === 80) return en ? "Passing shower" : "Lluvia pasajera";
  if (code === 63 || code === 65 || code === 81 || code === 82) return en ? "Heavy rain" : "Lluvia fuerte";
  if (code >= 95) return en ? "Thunderstorm" : "Tormenta eléctrica";
  return en ? "Coastal clouds" : "Nubosidad costera";
}

export function computeBeachVerdict(reading, lang = "es") {
  const en = lang === "en";
  const isDay = Number(reading?.is_day ?? 1) === 1;
  const code = Number(reading?.weather_code ?? 2);
  const precip = Number(reading?.precipitation ?? 0);
  const cloud = Number(reading?.cloud_cover ?? 40);
  const wind = Number(reading?.wind_speed_10m ?? 10);
  const wave = reading?.wave_height == null ? null : Number(reading.wave_height);
  const uv = reading?.uv_index == null ? null : Number(reading.uv_index);
  const wmoLabel = describeWmo(code, lang);

  if (!isDay) {
    const rainyNight = precip >= 0.2 || code >= 51;
    const roughNight = wave != null && wave >= 1.8;
    return {
      key: "noche",
      score: 0,
      icon: "night",
      wmoLabel,
      verdict: en ? "Nighttime on the coast" : "Es de noche en la costa",
      advice: rainyNight
        ? en
          ? "Coastal rain tonight; keep to roofed spots or dinner indoors and wait for daylight to swim."
          : "Noche con lluvia en la costa; mejor cena bajo techo y deja el baño de mar para el día."
        : roughNight
          ? en
            ? "Night with active surf on the beach; enjoy the breeze from the boardwalk and swim tomorrow in daylight."
            : "Noche con oleaje activo en la orilla; disfruta la brisa desde el malecón y vuelve al mar de día."
          : en
            ? "Calm coastal evening for dinner or a boardwalk stroll; save swimming for daylight."
            : "Noche tranquila para cenar o caminar el malecón; para entrar al mar, vuelve con luz de día.",
    };
  }

  const hasThunder = code >= 95;
  const hasHeavyRain = [63, 65, 81, 82].includes(code) || precip > 2.5;
  const hasDangerousWave = wave != null && wave >= 2.4;

  if (hasThunder || hasHeavyRain || hasDangerousWave) {
    let advice;
    if (hasThunder) {
      advice = en
        ? "Electrical activity reported nearby. Stay off open beaches and wait indoors until it clears."
        : "Tormenta eléctrica en la zona. Evita la playa abierta y espera bajo techo a que pase.";
    } else if (hasDangerousWave) {
      advice = en
        ? `Heavy surf around ${wave.toFixed(1)} m with strong rip potential. Stay on dry ground or sheltered paths.`
        : `Oleaje fuerte cerca de ${wave.toFixed(1)} m y riesgo de resacas. Mejor camina fuera del agua.`;
    } else {
      advice = en
        ? "Steady downpour right now. Wait for a break in town before heading to the sand."
        : "Aguacero intenso en curso. Espera un claro antes de bajar a la arena.";
    }
    return {
      key: "no-playa",
      score: 1,
      icon: "storm",
      wmoLabel,
      verdict: en ? "Skip the beach right now" : "Mejor no ir a la playa ahora",
      advice,
    };
  }

  const isShower = [51, 53, 55, 61, 80].includes(code) || precip >= 0.2;
  if (isShower) {
    const waveClause =
      wave != null && wave >= 1.6
        ? en
          ? " Surf is also lively."
          : " El oleaje también está movido."
        : "";
    return {
      key: "chubasco",
      score: 2,
      icon: "shower",
      wmoLabel,
      verdict: en ? "Passing shower: wait for a break" : "Lluvia pasajera: espera un claro",
      advice: en
        ? `Brief Caribbean drizzle or shower (${precip.toFixed(1)} mm/h). Grab a coffee and recheck in 15 min.${waveClause}`
        : `Chubasco caribeño breve (${precip.toFixed(1)} mm/h). Tómate un café y revisa de nuevo en 15 min.${waveClause}`,
    };
  }

  const roughSea = (wave != null && wave >= 1.6) || wind >= 30;
  if (roughSea) {
    const waveDetail =
      wave != null
        ? en
          ? `Dry skies, but swell is at ${wave.toFixed(1)} m with wind around ${Math.round(wind)} km/h.`
          : `Sin lluvia activa, pero hay oleaje de ${wave.toFixed(1)} m y viento de ${Math.round(wind)} km/h.`
        : en
          ? `Dry skies with brisk coastal wind (${Math.round(wind)} km/h) stirring up surf.`
          : `Sin lluvia activa, pero el viento costero (${Math.round(wind)} km/h) agita la orilla.`;
    return {
      key: "oleaje",
      score: 3,
      icon: "wave",
      wmoLabel,
      verdict: en ? "Beach with swell caution" : "Playa con precaución por oleaje",
      advice: en
        ? `${waveDetail} Better for walking the shore or sheltered bays like Cahuita.`
        : `${waveDetail} Ideal para caminar la orilla o buscar bahías más calmas como Cahuita.`,
    };
  }

  const uvWarn =
    uv != null && uv >= 8
      ? en
        ? ` High UV (${Math.round(uv)}), bring reef-safe sunscreen.`
        : ` Radiación UV alta (${Math.round(uv)}), lleva gorra y protector.`
      : "";

  const isPartly = code >= 2 || cloud >= 55 || wind >= 22;
  if (isPartly) {
    return {
      key: "bueno",
      score: 4,
      icon: "partly",
      wmoLabel,
      verdict: en ? "Good time for the beach" : "Buen momento para la playa",
      advice: en
        ? `Dry with filtered clouds and steady coastal breeze. Comfortable for swimming and reef trails.${uvWarn}`
        : `Sin lluvia, nubes dispersas y brisa pareja. Cómodo para nadar o caminar frente al mar.${uvWarn}`,
    };
  }

  return {
    key: "perfecto",
    score: 5,
    icon: "sun",
    wmoLabel,
    verdict: en ? "Perfect beach weather" : "Perfecto para ir a la playa",
    advice: en
      ? `Clear Caribbean sky, dry air, and manageable surf. Prime window to hit the sand.${uvWarn}`
      : `Cielo abierto, aire seco y mar manejable. Ventana ideal para bajar directo a la arena.${uvWarn}`,
  };
}

function readCache(zoneId) {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const store = JSON.parse(raw);
    const entry = store?.[zoneId];
    if (!entry || Date.now() - entry.savedAt > CACHE_TTL_MS) return null;
    return entry.data;
  } catch {
    return null;
  }
}

function writeCache(zoneId, data) {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    const store = raw ? JSON.parse(raw) : {};
    store[zoneId] = { savedAt: Date.now(), data };
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(store));
  } catch {
    /* ignore storage quota errors */
  }
}

async function fetchWithTimeout(url) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    window.clearTimeout(timer);
  }
}

function extractCurrentUv(forecastJson) {
  const times = forecastJson?.hourly?.time;
  const values = forecastJson?.hourly?.uv_index;
  const currentTime = forecastJson?.current?.time;
  if (!Array.isArray(times) || !Array.isArray(values) || !currentTime) return null;
  const prefix = String(currentTime).slice(0, 13);
  const idx = times.findIndex((stamp) => String(stamp).startsWith(prefix));
  if (idx < 0) return null;
  const val = Number(values[idx]);
  return Number.isFinite(val) ? val : null;
}

async function loadZoneWeather(zone, { force = false } = {}) {
  if (!force) {
    const cached = readCache(zone.id);
    if (cached) return cached;
  }

  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${zone.lat}&longitude=${zone.lon}` +
    `&current=temperature_2m,apparent_temperature,relative_humidity_2m,is_day,precipitation,rain,weather_code,cloud_cover,wind_speed_10m` +
    `&hourly=uv_index&timezone=America%2FCosta_Rica&forecast_days=1`;
  const marineUrl =
    `https://marine-api.open-meteo.com/v1/marine?latitude=${zone.marineLat}&longitude=${zone.marineLon}` +
    `&current=wave_height,wave_period&timezone=America%2FCosta_Rica`;

  const [forecastRes, marineRes] = await Promise.allSettled([
    fetchWithTimeout(forecastUrl),
    fetchWithTimeout(marineUrl),
  ]);

  if (forecastRes.status !== "fulfilled" || !forecastRes.value?.current) {
    throw new Error("Forecast unavailable");
  }

  const cur = forecastRes.value.current;
  const marineCur = marineRes.status === "fulfilled" ? marineRes.value?.current : null;
  const waveHeight =
    marineCur && typeof marineCur.wave_height === "number" ? marineCur.wave_height : null;
  const wavePeriod =
    marineCur && typeof marineCur.wave_period === "number" ? marineCur.wave_period : null;

  const reading = {
    time: cur.time || "",
    temperature_2m: cur.temperature_2m,
    apparent_temperature: cur.apparent_temperature,
    relative_humidity_2m: cur.relative_humidity_2m,
    is_day: cur.is_day,
    precipitation: cur.precipitation,
    weather_code: cur.weather_code,
    cloud_cover: cur.cloud_cover,
    wind_speed_10m: cur.wind_speed_10m,
    uv_index: extractCurrentUv(forecastRes.value),
    wave_height: waveHeight,
    wave_period: wavePeriod,
  };

  writeCache(zone.id, reading);
  return reading;
}

export function initWeather() {
  const root = $("[data-beach-now]");
  if (!root) return null;

  const zoneButtons = $$("[data-weather-zone]", root);
  const refreshBtn = $("[data-weather-refresh]", root);
  const iconBox = $("[data-weather-icon]", root);
  const verdictEl = $("[data-weather-verdict]", root);
  const adviceEl = $("[data-weather-advice]", root);
  const meterEl = $("[data-weather-meter]", root);
  const scoreEl = $("[data-weather-score]", root);
  const timeEl = $("[data-weather-time]", root);
  const tempEl = $("[data-weather-temp]", root);
  const rainEl = $("[data-weather-rain]", root);
  const waveEl = $("[data-weather-wave]", root);
  const windEl = $("[data-weather-wind]", root);

  let activeZone = "limon";
  let requestSeq = 0;

  const syncZoneButtons = () => {
    zoneButtons.forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.weatherZone === activeZone));
    });
  };

  const renderReading = (zone, reading) => {
    const verdict = computeBeachVerdict(reading, LANG);
    root.dataset.level = verdict.key;
    if (iconBox) iconBox.dataset.icon = verdict.icon;
    if (verdictEl) verdictEl.textContent = verdict.verdict;
    if (adviceEl) adviceEl.textContent = verdict.advice;

    if (meterEl) {
      meterEl.dataset.score = String(verdict.score);
      meterEl.dataset.level = verdict.key;
      meterEl.setAttribute("aria-valuenow", String(verdict.score));
      meterEl.setAttribute("aria-valuetext", `${verdict.score} / 5, ${verdict.verdict}`);
    }

    if (scoreEl) {
      scoreEl.textContent =
        verdict.score === 0
          ? t("0/5, noche", "0/5, night")
          : `${verdict.score}/5`;
    }

    const timePart = String(reading.time || "").slice(11, 16);
    if (timeEl) {
      const zoneLabel = isEn ? zone.beachEn : zone.beachEs;
      timeEl.textContent = timePart
        ? `${zoneLabel}, ${timePart} CR`
        : zoneLabel;
    }

    if (tempEl) {
      const tempVal = Number(reading.temperature_2m);
      const feelVal = Number(reading.apparent_temperature);
      tempEl.textContent = Number.isFinite(tempVal)
        ? Number.isFinite(feelVal)
          ? `${tempVal.toFixed(1)} °C (${t("ST", "feels")} ${Math.round(feelVal)}°)`
          : `${tempVal.toFixed(1)} °C`
        : "--";
    }

    if (rainEl) {
      const precipVal = Number(reading.precipitation ?? 0);
      rainEl.textContent = `${verdict.wmoLabel}, ${precipVal.toFixed(1)} mm`;
    }

    if (waveEl) {
      if (reading.wave_height != null && Number.isFinite(reading.wave_height)) {
        const periodStr =
          reading.wave_period != null && Number.isFinite(reading.wave_period)
            ? `, ${Math.round(reading.wave_period)} s`
            : "";
        waveEl.textContent = `${reading.wave_height.toFixed(1)} m${periodStr}`;
      } else {
        waveEl.textContent = t("Sin dato marino", "No swell data");
      }
    }

    if (windEl) {
      const windVal = Math.round(Number(reading.wind_speed_10m ?? 0));
      const uvStr =
        reading.uv_index != null && Number.isFinite(reading.uv_index) && Number(reading.is_day ?? 1) === 1
          ? `, UV ${Math.round(reading.uv_index)}`
          : "";
      windEl.textContent = `${windVal} km/h${uvStr}`;
    }
  };

  const renderError = (zone) => {
    root.dataset.level = "offline";
    if (iconBox) iconBox.dataset.icon = "partly";
    if (verdictEl) verdictEl.textContent = t("Sin señal en vivo ahora", "Live feed unavailable right now");
    if (adviceEl) {
      adviceEl.textContent = t(
        "No pudimos consultar Open-Meteo desde este navegador. Usa el calendario estacional IMN/SINAC abajo o reintenta en un momento.",
        "Could not reach Open-Meteo from this browser. Use the IMN/SINAC season calendar below or try refreshing."
      );
    }
    if (meterEl) {
      meterEl.dataset.score = "0";
      meterEl.dataset.level = "offline";
      meterEl.setAttribute("aria-valuenow", "0");
    }
    if (scoreEl) scoreEl.textContent = "--";
    if (timeEl) timeEl.textContent = isEn ? zone.beachEn : zone.beachEs;
    if (tempEl) tempEl.textContent = "--";
    if (rainEl) rainEl.textContent = "--";
    if (waveEl) waveEl.textContent = "--";
    if (windEl) windEl.textContent = "--";
  };

  const refresh = async ({ force = false } = {}) => {
    const seq = ++requestSeq;
    const zone = WEATHER_ZONES[activeZone] || WEATHER_ZONES.limon;
    root.dataset.loading = "true";
    refreshBtn?.setAttribute("aria-busy", "true");
    try {
      const reading = await loadZoneWeather(zone, { force });
      if (seq !== requestSeq) return;
      renderReading(zone, reading);
    } catch {
      if (seq !== requestSeq) return;
      renderError(zone);
    } finally {
      if (seq === requestSeq) {
        delete root.dataset.loading;
        refreshBtn?.removeAttribute("aria-busy");
      }
    }
  };

  zoneButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextZone = btn.dataset.weatherZone;
      if (!nextZone || !WEATHER_ZONES[nextZone] || nextZone === activeZone) return;
      activeZone = nextZone;
      syncZoneButtons();
      refresh({ force: false });
    });
  });

  refreshBtn?.addEventListener("click", () => {
    refresh({ force: true });
  });

  syncZoneButtons();
  refresh({ force: false });

  return {
    refresh,
    setZone(zoneId) {
      if (!WEATHER_ZONES[zoneId]) return;
      activeZone = zoneId;
      syncZoneButtons();
      refresh({ force: false });
    },
  };
}
