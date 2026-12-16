import { $, formatDuration } from "./helpers.js";
import { t } from "./i18n.js";
import {
  getPlaceById,
  computeRoutesFromNode,
  computeTimesFromCoords,
} from "./race-routes.js";

const IP_GEO_ENDPOINTS = [
  "https://get.geojs.io/v1/ip/geo.json",
  "https://ipwho.is/",
  "https://freeipapi.com/api/json",
];

async function getGeoPermissionState() {
  try {
    if (!navigator.permissions?.query) return "unknown";
    const status = await navigator.permissions.query({ name: "geolocation" });
    return status?.state || "unknown";
  } catch {
    return "unknown";
  }
}

async function fetchNetworkCoords() {
  for (const url of IP_GEO_ENDPOINTS) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4000);
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) continue;
      const data = await response.json();
      if (data && data.success === false) continue;
      const lat = Number(data?.latitude);
      const lon = Number(data?.longitude);
      if (
        Number.isFinite(lat) &&
        Number.isFinite(lon) &&
        Math.abs(lat) <= 90 &&
        Math.abs(lon) <= 180
      ) {
        return { lat, lon };
      }
    } catch {
      // Try next keyless CORS provider.
    } finally {
      window.clearTimeout(timer);
    }
  }
  return null;
}

export function initRaceStart(race) {
  const root = $("[data-start-picker]");
  if (!root || !race) return;

  const select = $("[data-start-select]", root);
  const gpsOption = $("[data-gps-option]", select);
  const geo = $("[data-start-geo]", root);
  const resetBtn = $("[data-start-reset]", root);
  const note = $("[data-start-note]", root);

  const setNote = (text, error = false) => {
    note.textContent = text;
    note.classList.toggle("is-error", error);
  };

  const clearNote = () => {
    note.textContent = "";
    note.classList.remove("is-error");
  };

  const applyPlace = (place, customNote = "") => {
    const { times, paths } = computeRoutesFromNode(place.id);
    race.applyOrigin(
      { ...place, coords: { lat: place.lat, lon: place.lon } },
      times,
      { animate: true, replay: true, paths }
    );
    gpsOption.hidden = true;
    select.value = place.id;
    resetBtn.hidden = place.id === "limon";
    if (customNote) setNote(customNote);
    else clearNote();
  };

  const applyCoords = (lat, lon, source = "gps") => {
    const result = computeTimesFromCoords(lat, lon);

    if (result.status === "matched") {
      const message =
        source === "network"
          ? t(
              `Ubicación aproximada por red: ${result.origin.name}. No se guarda.`,
              `Approximate IP location: ${result.origin.name}. Not stored.`
            )
          : t(
              `Ubicación detectada: ${result.origin.name}. No se guarda.`,
              `Detected location: ${result.origin.name}. Not stored.`
            );
      applyPlace(result.origin, message);
      return;
    }

    if (result.status === "estimated") {
      gpsOption.hidden = false;
      select.value = "gps";
      race.applyOrigin(result.origin, result.times, {
        animate: true,
        replay: true,
        paths: result.paths,
      });
      resetBtn.hidden = false;
      const message =
        source === "network"
          ? t(
              `Aproximación por red vía ${result.viaPlace.name}, ~${formatDuration(result.extraMinutes)} de enlace. No se guarda.`,
              `Approximate IP via ${result.viaPlace.name}, ~${formatDuration(result.extraMinutes)} drive. Not stored.`
            )
          : t(
              `Vía ${result.viaPlace.name}, ~${formatDuration(result.extraMinutes)} de enlace. No se guarda.`,
              `Via ${result.viaPlace.name}, ~${formatDuration(result.extraMinutes)} drive. Not stored.`
            );
      setNote(message);
      return;
    }

    setNote(
      t(
        `Ubicación fuera del corredor del Caribe (${Math.round(result.distanceKm)} km). Elige una salida en Costa Rica.`,
        `Location outside the Caribbean corridor (${Math.round(result.distanceKm)} km). Choose an origin in Costa Rica.`
      ),
      true
    );
  };

  const finishBusy = () => {
    geo.disabled = false;
    geo.removeAttribute("aria-busy");
  };

  const tryNetworkFallback = async () => {
    setNote(t("Sin señal GPS, probando ubicación aproximada...", "No GPS fix, checking approximate location..."));
    const coords = await fetchNetworkCoords();
    finishBusy();
    if (coords) {
      applyCoords(coords.lat, coords.lon, "network");
      return;
    }
    setNote(
      t(
        "Sin señal de ubicación en este navegador. Elige una salida en la lista.",
        "Location unavailable in this browser. Pick a starting point from the list."
      ),
      true
    );
    select.focus();
  };

  select.addEventListener("change", () => {
    const place = getPlaceById(select.value);
    if (!place) return;
    applyPlace(place);
  });

  geo.addEventListener("click", async () => {
    geo.disabled = true;
    geo.setAttribute("aria-busy", "true");
    setNote(t("Buscando tu ubicación...", "Finding your location..."));

    if (!navigator.geolocation) {
      await tryNetworkFallback();
      return;
    }

    const prePerm = await getGeoPermissionState();
    if (prePerm === "denied") {
      finishBusy();
      setNote(
        t(
          "Permiso de ubicación bloqueado en el navegador. Actívalo o elige una salida en la lista.",
          "Location permission blocked in browser. Enable it or choose a starting point in the list."
        ),
        true
      );
      select.focus();
      return;
    }

    const timeout = prePerm === "granted" ? 3500 : 10000;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        finishBusy();
        applyCoords(position.coords.latitude, position.coords.longitude, "gps");
      },
      async (err) => {
        if (err && err.code === 1) {
          const postPerm = await getGeoPermissionState();
          if (postPerm !== "granted") {
            finishBusy();
            setNote(
              t(
                "Permiso de ubicación bloqueado en el navegador. Actívalo o elige una salida en la lista.",
                "Location permission blocked in browser. Enable it or choose a starting point in the list."
              ),
              true
            );
            select.focus();
            return;
          }
        }
        await tryNetworkFallback();
      },
      { enableHighAccuracy: false, timeout, maximumAge: 0 }
    );
  });

  resetBtn.addEventListener("click", () => {
    const limon = getPlaceById("limon");
    if (!limon) return;
    applyPlace(limon);
  });

  return {
    selectPlace(placeId) {
      const place = getPlaceById(placeId);
      if (place) applyPlace(place);
    },
  };
}
