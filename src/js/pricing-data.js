import { t } from "./i18n.js";

export const LODGING = {
  hostal: { name: t("Hostal", "Hostel"), detail: t("Litera compartida", "Shared bunk"), people: 1, night: 10000 },
  casa: { name: t("Casa", "Guesthouse"), detail: t("Cuarto privado", "Private room"), people: 2, night: 16000 },
  cabana: { name: t("Cabaña", "Cabina"), detail: t("Cabaña con cocina", "Cabina with kitchen"), people: 4, night: 22000 },
  hotel: { name: "Hotel", detail: t("Frente al mar", "Oceanfront"), people: 2, night: 45000 },
};

export const PLACES = {
  limon: { name: "Limón", base: 3000 },
  cahuita: { name: "Cahuita", base: 1500 },
  puerto: { name: "Puerto Viejo", base: 2000 },
};

export const RHYTHMS = {
  suave: { name: t("Suave", "Relaxed"), stops: 2 },
  equilibrado: { name: t("Equilibrado", "Balanced"), stops: 3 },
  intenso: { name: t("Intenso", "Full pace"), stops: 4 },
};

export const FOOD = 9000;
export const STOP = 2500;
export const TRANSPORT = 3000;

export const PRESETS = [
  { key: "mochilero", name: t("Mochilero", "Backpacker"), lodging: "hostal", place: "limon", rhythm: "suave", why: t("Hostal, Limón y ritmo suave.", "Hostel in Limón at a relaxed pace.") },
  { key: "cahuita", name: t("Cahuita suave", "Easy Cahuita"), lodging: "casa", place: "cahuita", rhythm: "suave", why: t("Casa en Cahuita y ritmo suave.", "Guesthouse in Cahuita at a relaxed pace.") },
  { key: "intenso", name: t("Ritmo intenso", "Full pace"), lodging: "casa", place: "limon", rhythm: "intenso", why: t("Casa en Limón y ritmo intenso.", "Guesthouse in Limón at a full pace.") },
  { key: "puerto", name: "Puerto Viejo", lodging: "cabana", place: "puerto", rhythm: "equilibrado", why: t("Cabaña en Puerto Viejo y ritmo equilibrado.", "Cabina in Puerto Viejo at a balanced pace.") },
  { key: "clasica", name: t("Cabaña clásica", "Classic cabina"), lodging: "cabana", place: "limon", rhythm: "equilibrado", why: t("Cabaña en Limón y ritmo equilibrado.", "Cabina in Limón at a balanced pace.") },
  { key: "hotel", name: t("Hotel al mar", "Seafront hotel"), lodging: "hotel", place: "limon", rhythm: "suave", why: t("Hotel frente al mar en Limón y ritmo suave.", "Oceanfront hotel in Limón at a relaxed pace.") },
];

export const SCENARIOS = [
  { key: "mochilero", name: t("Mochilero", "Backpacker"), budget: 35000, lodging: "hostal", detail: t("Hostal en Limón", "Hostel in Limón") },
  { key: "casa", name: t("Casa y calma", "Quiet guesthouse"), budget: 45000, lodging: "casa", detail: t("Casa en Limón", "Guesthouse in Limón") },
  { key: "hotel", name: t("Hotel al mar", "Seafront hotel"), budget: 70000, lodging: "hotel", detail: t("Hotel en Limón", "Hotel in Limón") },
];

export const daysTotal = (state) => {
  const lodging = LODGING[state.lodging].night;
  const stops = RHYTHMS[state.rhythm].stops;
  const base = PLACES[state.place].base;
  return (lodging + FOOD + stops * STOP + base) * state.days;
};

export const budgetBase = (lodging) => LODGING[lodging].night + FOOD + TRANSPORT;

export const budgetStops = (budget, lodging) =>
  Math.max(0, Math.floor((budget - budgetBase(lodging)) / STOP));

export const tierForStops = (stops) => {
  if (stops <= 2) return 0;
  if (stops <= 4) return 1;
  if (stops <= 6) return 2;
  return 3;
};
