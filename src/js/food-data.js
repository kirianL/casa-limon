import foodCaribe from "../data/comida/caribe.json" with { type: "json" };
import { formatColones } from "./helpers.js";

export const FOOD_DATASET = foodCaribe;

export const FOOD_PLACE_LABELS = {
  all: "Todo el Caribe",
  limon: "Limón centro",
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
  all: "Todos",
  soda_caribena: "Soda",
  restaurante: "Restaurante",
  marisqueria: "Mariscos",
  cafe_panaderia: "Café y pan",
};

export const FOOD_CATEGORY_PLURALS = {
  all: ["lugar verificado", "lugares verificados"],
  soda_caribena: ["soda caribeña", "sodas caribeñas"],
  restaurante: ["restaurante", "restaurantes"],
  marisqueria: ["marisquería", "marisquerías"],
  cafe_panaderia: ["café y panadería", "cafés y panaderías"],
};

export const FOOD_PRICE_TIERS = {
  economico: "Rango económico",
  medio: "Rango medio",
  especial: "Rango especial",
};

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
      secondary: "por plato, carta oficial",
    };
  }
  return {
    primary: FOOD_PRICE_TIERS[item?.price_tier] || "Consultar carta",
    secondary: "sin carta oficial en línea",
  };
}

export function formatFoodDishes(dishes) {
  if (!Array.isArray(dishes) || !dishes.length) return "";
  return `Platos documentados: ${dishes.join(", ")}.`;
}

export function formatFoodHighlights(highlights) {
  if (!Array.isArray(highlights) || !highlights.length) return "";
  const formatted = highlights.map((raw, index) => {
    const text = String(raw || "").trim();
    if (!text || index === 0) return text;
    if (/^(?:ICT|CATCCAS|Google\b|Visit\b|Puerto\b|Limón\b|Cahuita\b)/.test(text)) return text;
    const second = text.charAt(1);
    if (second && second === second.toLowerCase() && second !== second.toUpperCase()) {
      return text.charAt(0).toLowerCase() + text.slice(1);
    }
    return text;
  });
  return `${formatted.join(", ")}.`;
}
