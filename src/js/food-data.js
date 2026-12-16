import foodCaribe from "../data/comida/caribe.json" with { type: "json" };
import EN_DIR from "../data/en-directory.json" with { type: "json" };
import { formatColones } from "./helpers.js";
import { isEn, t } from "./i18n.js";

export const FOOD_DATASET = foodCaribe;

export const FOOD_PLACE_LABELS = {
  all: t("Todo el Caribe", "All Caribbean"),
  limon: t("Limón centro", "Limón town"),
  cahuita: "Cahuita",
  puerto: "Puerto Viejo",
};

export const FOOD_MAP_STOPS = {
  all: "cahuita",
  limon: "limon",
  cahuita: "cahuita",
  puerto: "puerto_viejo",
};

export const FOOD_CATEGORY_LABELS = {
  all: t("Todos", "All"),
  soda_caribena: "Soda",
  restaurante: t("Restaurante", "Restaurant"),
  marisqueria: t("Mariscos", "Seafood"),
  cafe_panaderia: t("Café y pan", "Cafe & bakery"),
};

export const FOOD_CATEGORY_PLURALS = isEn
  ? {
      all: ["verified spot", "verified spots"],
      soda_caribena: ["Caribbean soda", "Caribbean sodas"],
      restaurante: ["restaurant", "restaurants"],
      marisqueria: ["seafood spot", "seafood spots"],
      cafe_panaderia: ["cafe & bakery", "cafes & bakeries"],
    }
  : {
      all: ["lugar verificado", "lugares verificados"],
      soda_caribena: ["soda caribeña", "sodas caribeñas"],
      restaurante: ["restaurante", "restaurantes"],
      marisqueria: ["marisquería", "marisquerías"],
      cafe_panaderia: ["café y panadería", "cafés y panaderías"],
    };

export const FOOD_PRICE_TIERS = {
  economico: t("Rango económico", "Budget range"),
  medio: t("Rango medio", "Mid range"),
  especial: t("Rango especial", "Higher range"),
};

export function getFoodCopy(item) {
  const en = isEn ? EN_DIR.food?.[item.id] : null;
  return {
    summary: en?.summary || item.summary_es || "",
    highlights: en?.highlights || item.highlights || [],
    hours: en?.hours !== undefined ? en.hours : item.hours_summary_es,
    dishes: en?.dishes || item.signature_dishes || [],
  };
}

export function filterFoodListings({ zone = "limon", category = "all", vegOnly = false } = {}) {
  const list = FOOD_DATASET?.listings || [];
  return list.filter((item) => {
    if (zone !== "all" && item.place !== zone) return false;
    if (category !== "all" && item.category !== category) return false;
    if (vegOnly && !item.vegetarian_friendly) return false;
    return true;
  });
}

export function formatFoodPrice(item) {
  const range = item?.price_range_crc;
  if (range && typeof range.min === "number" && typeof range.max === "number") {
    return {
      primary: `${formatColones(range.min)}–${formatColones(range.max)}`,
      secondary: t("por plato, carta oficial", "per plate, published menu"),
    };
  }
  return {
    primary: FOOD_PRICE_TIERS[item?.price_tier] || t("Consultar carta", "Check menu"),
    secondary: t("sin carta oficial en línea", "no online menu price"),
  };
}

export function formatFoodDishes(dishes) {
  if (!Array.isArray(dishes) || !dishes.length) return "";
  return t(`Platos documentados: ${dishes.join(", ")}.`, `Documented dishes: ${dishes.join(", ")}.`);
}

export function formatFoodHighlights(highlights) {
  if (!Array.isArray(highlights) || !highlights.length) return "";
  const formatted = highlights.map((raw, index) => {
    const text = String(raw || "").trim();
    if (!text || index === 0) return text;
    if (/^(?:ICT|CATCCAS|Google\b|Visit\b|Puerto\b|Limón\b|Cahuita\b|Wi-Fi)/.test(text)) return text;
    const second = text.charAt(1);
    if (second && second === second.toLowerCase() && second !== second.toUpperCase()) {
      return text.charAt(0).toLowerCase() + text.slice(1);
    }
    return text;
  });
  return `${formatted.join(", ")}.`;
}
