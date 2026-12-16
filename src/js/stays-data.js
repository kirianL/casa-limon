import puertoViejo from "../data/hospedajes/puerto-viejo.json" with { type: "json" };

export const CATEGORY_MAP = {
  hostel: "hostal",
  casa_villa: "casa",
  cabana_bungalow: "cabana",
  hotel: "hotel",
};

export const CATEGORY_LABELS = {
  all: "Todos",
  hostal: "Hostal",
  casa: "Casa",
  cabana: "Cabaña",
  hotel: "Hotel",
};

export const CATEGORY_PLURALS = {
  all: ["hospedaje", "hospedajes"],
  hostal: ["hostal", "hostales"],
  casa: ["casa o villa", "casas y villas"],
  cabana: ["cabaña", "cabañas"],
  hotel: ["hotel", "hoteles"],
};

export const STAYS_BY_PLACE = {
  puerto: puertoViejo,
};

const BREAKDOWN_LABELS = {
  dorm_bed: "Litera",
  private_room: "Privada",
  dorm_or_tent: "Litera o tienda",
  private_or_studio: "Privada o estudio",
};

const KEEP_CAPS = /^(?:Wi-Fi|Playa\b|Puerto\b|Google\b|Limón\b|Cahuita\b)/;

export function getDatasetForPlace(placeKey) {
  if (placeKey && STAYS_BY_PLACE[placeKey]) {
    return {
      dataset: STAYS_BY_PLACE[placeKey],
      destinationKey: placeKey,
      isFallback: false,
    };
  }
  return {
    dataset: STAYS_BY_PLACE.puerto,
    destinationKey: "puerto",
    isFallback: true,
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
