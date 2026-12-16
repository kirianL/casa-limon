export const LODGING = {
  hostal: { name: "Hostal", detail: "Litera compartida", people: 1, night: 10000 },
  casa: { name: "Casa", detail: "Cuarto privado", people: 2, night: 16000 },
  cabana: { name: "Cabaña", detail: "Cabaña con cocina", people: 4, night: 22000 },
  hotel: { name: "Hotel", detail: "Frente al mar", people: 2, night: 45000 },
};

export const PLACES = {
  limon: { name: "Limón", base: 3000 },
  cahuita: { name: "Cahuita", base: 1500 },
  puerto: { name: "Puerto Viejo", base: 2000 },
};

export const RHYTHMS = {
  suave: { name: "Suave", stops: 2 },
  equilibrado: { name: "Equilibrado", stops: 3 },
  intenso: { name: "Intenso", stops: 4 },
};

export const FOOD = 9000;
export const STOP = 2500;
export const TRANSPORT = 3000;

export const PRESETS = [
  { key: "mochilero", name: "Mochilero", lodging: "hostal", place: "limon", rhythm: "suave", why: "Hostal, Limón y ritmo suave." },
  { key: "cahuita", name: "Cahuita suave", lodging: "casa", place: "cahuita", rhythm: "suave", why: "Casa en Cahuita y ritmo suave." },
  { key: "intenso", name: "Ritmo intenso", lodging: "casa", place: "limon", rhythm: "intenso", why: "Casa en Limón y ritmo intenso." },
  { key: "puerto", name: "Puerto Viejo", lodging: "cabana", place: "puerto", rhythm: "equilibrado", why: "Cabaña en Puerto Viejo y ritmo equilibrado." },
  { key: "clasica", name: "Cabaña clásica", lodging: "cabana", place: "limon", rhythm: "equilibrado", why: "Cabaña en Limón y ritmo equilibrado." },
  { key: "hotel", name: "Hotel al mar", lodging: "hotel", place: "limon", rhythm: "suave", why: "Hotel frente al mar en Limón y ritmo suave." },
];

export const SCENARIOS = [
  { key: "mochilero", name: "Mochilero", budget: 35000, lodging: "hostal", detail: "Hostal en Limón" },
  { key: "casa", name: "Casa y calma", budget: 45000, lodging: "casa", detail: "Casa en Limón" },
  { key: "hotel", name: "Hotel al mar", budget: 70000, lodging: "hotel", detail: "Hotel en Limón" },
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
