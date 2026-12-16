import limon from "../data/hospedajes/limon.json" with { type: "json" };
import cahuita from "../data/hospedajes/cahuita.json" with { type: "json" };
import puertoViejo from "../data/hospedajes/puerto-viejo.json" with { type: "json" };
import EN_DIR from "../data/en-directory.json" with { type: "json" };
import { isEn, t } from "./i18n.js";

export const CATEGORY_MAP = {
  hostel: "hostal",
  casa_villa: "casa",
  cabana_bungalow: "cabana",
  hotel: "hotel",
};

export const CATEGORY_LABELS = {
  all: t("Todos", "All"),
  hostal: t("Hostal", "Hostel"),
  casa: t("Casa", "Guesthouse"),
  cabana: t("Cabaña", "Cabina"),
  hotel: "Hotel",
};

export const CATEGORY_PLURALS = isEn
  ? {
      all: ["stay", "stays"],
      hostal: ["hostel", "hostels"],
      casa: ["guesthouse", "guesthouses"],
      cabana: ["cabina", "cabinas"],
      hotel: ["hotel", "hotels"],
    }
  : {
      all: ["hospedaje", "hospedajes"],
      hostal: ["hostal", "hostales"],
      casa: ["casa o cuarto", "casas y cuartos"],
      cabana: ["cabaña", "cabañas"],
      hotel: ["hotel", "hoteles"],
    };

export const STAY_PLACE_LABELS = {
  limon: t("Limón centro", "Limón town"),
  cahuita: "Cahuita",
  puerto: "Puerto Viejo",
};

export const STAYS_BY_PLACE = {
  limon,
  cahuita,
  puerto: puertoViejo,
};

const BREAKDOWN_LABELS = isEn
  ? {
      dorm_bed: "Dorm bunk",
      private_room: "Private",
      dorm_or_tent: "Dorm or tent",
      private_or_studio: "Private or studio",
    }
  : {
      dorm_bed: "Litera",
      private_room: "Privada",
      dorm_or_tent: "Litera o tienda",
      private_or_studio: "Privada o estudio",
    };

const KEEP_CAPS = /^(?:Wi-Fi|Playa\b|Puerto\b|Google\b|Limón\b|Cahuita\b|Sitio\b|Ficha\b|Aire\b|Accesibilidad\b|Ley\b|Law\b|Visit\b|Official\b|Direct\b|Beachfront\b)/;

export function getStayCopy(item) {
  const en = isEn ? EN_DIR.stays?.[item.id] : null;
  return {
    summary: en?.summary || item.profile?.summary_es || "",
    highlights: en?.highlights || item.profile?.highlights || [],
  };
}

export function getDatasetForPlace(placeKey) {
  const key = placeKey && STAYS_BY_PLACE[placeKey] ? placeKey : "limon";
  return {
    dataset: STAYS_BY_PLACE[key],
    destinationKey: key,
    isFallback: false,
  };
}

export function filterListings(dataset, { category = "all", familyOnly = false } = {}) {
  const list = dataset?.listings || [];
  return list.filter((item) => {
    const mapped = CATEGORY_MAP[item.category];
    if (category !== "all" && mapped !== category) return false;
    if (familyOnly && item.profile?.adults_only === true) return false;
    return true;
  });
}

export function formatUsdRange(min, max) {
  return `$${min}–$${max}`;
}

export function formatBreakdown(breakdown) {
  if (!breakdown) return "";
  const parts = Object.entries(breakdown)
    .filter(([, range]) => range && typeof range.min === "number" && typeof range.max === "number")
    .map(([key, range], index) => {
      const base = BREAKDOWN_LABELS[key] || key.replace(/_/g, " ");
      const label = index === 0 ? base : base.charAt(0).toLowerCase() + base.slice(1);
      return `${label} ${formatUsdRange(range.min, range.max)}`;
    });
  return parts.join(", ");
}

export function formatHighlights(highlights) {
  if (!Array.isArray(highlights) || !highlights.length) return "";
  const items = highlights.map((raw, index) => {
    const text = String(raw || "").trim();
    if (!text || index === 0) return text;
    if (KEEP_CAPS.test(text)) return text;
    const second = text.charAt(1);
    if (second && second === second.toLowerCase() && second !== second.toUpperCase()) {
      return text.charAt(0).toLowerCase() + text.slice(1);
    }
    return text;
  });
  return `${items.join(", ")}.`;
}
