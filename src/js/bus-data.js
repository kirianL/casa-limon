// Caribbean bus network for the "¿En bus?" board.
// Fares, route codes and distances come from ARESEP's open tariff register
// (pliego tarifario de autobús), effective 2026-10-28.

export const STATIONS = [
  { id: "san_jose", name: "San José", lat: 9.928, lon: -84.09, label: "top" },
  { id: "guapiles", name: "Guápiles", lat: 10.217, lon: -83.788, label: "top" },
  { id: "siquirres", name: "Siquirres", lat: 10.1, lon: -83.507, label: "top" },
  { id: "turrialba", name: "Turrialba", lat: 9.904, lon: -83.683, label: "bottom" },
  { id: "limon", name: "Limón", lat: 9.991, lon: -83.035, label: "top", hub: true },
  { id: "cahuita", name: "Cahuita", lat: 9.735, lon: -82.856, label: "right" },
  { id: "puerto_viejo", name: "Puerto Viejo", lat: 9.656, lon: -82.755, label: "right" },
  { id: "manzanillo", name: "Manzanillo", lat: 9.633, lon: -82.655, label: "bottom" },
  { id: "bribri", name: "Bribri", lat: 9.626, lon: -82.835, label: "left" },
  { id: "sixaola", name: "Sixaola", lat: 9.507, lon: -82.615, label: "bottom" },
];

export const LINES = [
  {
    id: "r32",
    es: "Ruta 32, San José a Limón",
    en: "Route 32, San José to Limón",
  },
  {
    id: "coast",
    es: "Caribe Sur, Limón a Manzanillo",
    en: "South Caribbean, Limón to Manzanillo",
  },
  {
    id: "talamanca",
    es: "Talamanca, Cahuita a Sixaola",
    en: "Talamanca, Cahuita to Sixaola",
  },
  {
    id: "ramal",
    es: "Ramal, Siquirres a Turrialba",
    en: "Branch, Siquirres to Turrialba",
  },
];

export const SEGMENTS = [
  { a: "san_jose", b: "guapiles", line: "r32" },
  { a: "guapiles", b: "siquirres", line: "r32" },
  { a: "siquirres", b: "limon", line: "r32" },
  { a: "limon", b: "cahuita", line: "coast" },
  { a: "cahuita", b: "puerto_viejo", line: "coast" },
  { a: "puerto_viejo", b: "manzanillo", line: "coast" },
  { a: "cahuita", b: "bribri", line: "talamanca" },
  { a: "bribri", b: "sixaola", line: "talamanca" },
  { a: "siquirres", b: "turrialba", line: "ramal" },
];

// Terminal index per station: which boarding point each fare uses.
export const TERMINALS = {
  san_jose: [
    { es: "Gran Terminal del Caribe", en: "Gran Terminal del Caribe", detailEs: "avenida 15", detailEn: "Avenue 15" },
    { es: "Terminal Atlántico Norte (MEPE)", en: "North Atlantic Terminal (MEPE)", detailEs: "avenida 9, calle 12", detailEn: "Avenue 9, Street 12" },
  ],
  guapiles: [{ es: "Terminal de buses de Guápiles", en: "Guápiles bus terminal" }],
  siquirres: [{ es: "Terminal Regional de Siquirres", en: "Siquirres regional terminal" }],
  limon: [
    { es: "Terminal MEPE", en: "MEPE terminal", detailEs: "calle 6, avenida 1", detailEn: "Street 6, Avenue 1" },
    { es: "Terminal Caribeños", en: "Caribeños terminal", detailEs: "avenida 1, calle 8", detailEn: "Avenue 1, Street 8" },
  ],
  cahuita: [{ es: "Boletería MEPE de Cahuita", en: "MEPE ticket office, Cahuita" }],
  puerto_viejo: [{ es: "Boletería MEPE de Puerto Viejo", en: "MEPE ticket office, Puerto Viejo" }],
  manzanillo: [{ es: "Parada de buses de Manzanillo", en: "Manzanillo bus stop" }],
  bribri: [{ es: "Boletería MEPE de Bribri", en: "MEPE ticket office, Bribri" }],
  sixaola: [{ es: "Parada de buses de Sixaola", en: "Sixaola bus stop" }],
  turrialba: [{ es: "Terminal de buses de Turrialba", en: "Turrialba bus terminal" }],
};

// a / b: station ids. aTerm / bTerm: terminal index at each end.
// price: regular adult fare in colones. km: average trip distance.
// minutes: only where the operator or the guide states a travel time.
export const FARES = [
  { a: "san_jose", b: "guapiles", route: "735", operator: "Guapileños", operatorFull: "Empresarios Guapileños", price: 1850, km: 63, aTerm: 0, bTerm: 0 },
  { a: "san_jose", b: "siquirres", route: "701", operator: "LINACO", operatorFull: "Líneas del Atlántico", price: 2370, km: 98, aTerm: 0, bTerm: 0 },
  { a: "san_jose", b: "limon", route: "703", operator: "Caribeños", operatorFull: "Autotransportes Caribeños", price: 4270, km: 156, aTerm: 0, bTerm: 1 },
  { a: "san_jose", b: "cahuita", route: "700", operator: "MEPE", operatorFull: "Autotransportes MEPE", price: 6390, km: 200, aTerm: 1, bTerm: 0 },
  { a: "san_jose", b: "puerto_viejo", route: "700", operator: "MEPE", operatorFull: "Autotransportes MEPE", price: 7440, km: 218, minutes: 270, aTerm: 1, bTerm: 0 },
  { a: "san_jose", b: "bribri", route: "700", operator: "MEPE", operatorFull: "Autotransportes MEPE", price: 8100, km: 231, aTerm: 1, bTerm: 0 },
  { a: "san_jose", b: "sixaola", route: "700", operator: "MEPE", operatorFull: "Autotransportes MEPE", price: 9130, km: 263, aTerm: 1, bTerm: 0 },
  { a: "guapiles", b: "siquirres", route: "736", operator: "TRACASA", operatorFull: "Transportes del Atlántico Caribeño", price: 1510, km: 40, aTerm: 0, bTerm: 0 },
  { a: "guapiles", b: "limon", route: "736", operator: "TRACASA", operatorFull: "Transportes del Atlántico Caribeño", price: 3730, km: 99, aTerm: 0, bTerm: 1 },
  { a: "siquirres", b: "limon", route: "736", operator: "TRACASA", operatorFull: "Transportes del Atlántico Caribeño", price: 2020, km: 59, minutes: 60, aTerm: 0, bTerm: 1 },
  { a: "siquirres", b: "turrialba", route: "702", operator: "Transtusa", operatorFull: "Transportes Turrialba", price: 2140, km: 48, aTerm: 0, bTerm: 0 },
  { a: "limon", b: "cahuita", route: "725", operator: "MEPE", operatorFull: "Autotransportes MEPE", price: 1660, km: 44, minutes: 40, aTerm: 0, bTerm: 0 },
  { a: "limon", b: "puerto_viejo", route: "725", operator: "MEPE", operatorFull: "Autotransportes MEPE", price: 2460, km: 61, minutes: 65, aTerm: 0, bTerm: 0 },
  { a: "limon", b: "manzanillo", route: "725", operator: "MEPE", operatorFull: "Autotransportes MEPE", price: 3360, km: 74, minutes: 85, aTerm: 0, bTerm: 0 },
  { a: "limon", b: "bribri", route: "725", operator: "MEPE", operatorFull: "Autotransportes MEPE", price: 3000, km: 75, minutes: 80, aTerm: 0, bTerm: 0 },
  { a: "limon", b: "sixaola", route: "725", operator: "MEPE", operatorFull: "Autotransportes MEPE", price: 4340, km: 107, minutes: 120, aTerm: 0, bTerm: 0 },
];

export const DEFAULT_STATION = "limon";
