/* Costa Rica road, canal, and trail routing for the 13 Caribbean stops. */
import { isEn, t } from "./i18n.js";

export const STOPS = [
  { id: "limon", name: t("Limón centro", "Limón town"), lat: 9.991, lon: -83.035 },
  { id: "isla_uvita", name: "Isla Uvita", lat: 9.993, lon: -83.012 },
  { id: "cahuita", name: "Cahuita", lat: 9.735, lon: -82.856 },
  { id: "puerto_vargas", name: "Puerto Vargas", lat: 9.72, lon: -82.82 },
  { id: "puerto_viejo", name: "Puerto Viejo", lat: 9.656, lon: -82.755 },
  { id: "punta_cocles", name: "Punta Cocles", lat: 9.648, lon: -82.725 },
  { id: "siquirres", name: "Siquirres", lat: 10.1, lon: -83.507 },
  { id: "bribri", name: "Bribri", lat: 9.626, lon: -82.835 },
  { id: "manzanillo", name: "Manzanillo", lat: 9.633, lon: -82.655 },
  { id: "sixaola", name: "Sixaola", lat: 9.507, lon: -82.615 },
  { id: "hitoy", name: "Hitoy Cerere", lat: 9.671, lon: -83.027 },
  { id: "tortuguero", name: "Tortuguero", lat: 10.541, lon: -83.503 },
  { id: "punta_mona", name: "Punta Mona", lat: 9.63, lon: -82.615 },
];

export const EDGES = [
  ["limon", "isla_uvita", 15],
  ["limon", "moin", 20],
  ["limon", "penshurt", 30],
  ["moin", "penshurt", 35],
  ["moin", "matina", 20],
  ["matina", "siquirres", 35],
  ["siquirres", "guapiles", 35],
  ["guapiles", "san_jose", 65],
  ["guapiles", "heredia", 65],
  ["san_jose", "heredia", 25],
  ["san_jose", "alajuela", 35],
  ["heredia", "alajuela", 20],
  ["san_jose", "cartago", 40],
  ["cartago", "turrialba", 65],
  ["turrialba", "siquirres", 55],
  ["moin", "tortuguero", 190],
  ["guapiles", "la_pavona", 65],
  ["la_pavona", "tortuguero", 65],
  ["penshurt", "hitoy", 120],
  ["penshurt", "cahuita", 10],
  ["cahuita", "puerto_vargas", 10],
  ["puerto_vargas", "hone_creek", 10],
  ["hone_creek", "puerto_viejo", 5],
  ["puerto_viejo", "punta_cocles", 5],
  ["punta_cocles", "manzanillo", 15],
  ["manzanillo", "punta_mona", 155],
  ["hone_creek", "bribri", 20],
  ["bribri", "sixaola", 40],
];

export const JUNCTIONS = [
  { id: "moin", name: "Moín", lat: 10.004, lon: -83.076 },
  { id: "penshurt", name: "Penshurt", lat: 9.811, lon: -82.912 },
  { id: "hone_creek", name: "Hone Creek", lat: 9.654, lon: -82.801 },
  { id: "la_pavona", name: "La Pavona", lat: 10.491, lon: -83.621 },
];

export const STOP_ART = {
  limon: "/assets/art/racer-02.png",
  isla_uvita: "/assets/art/racer-01.png",
  cahuita: "/assets/art/racer-04.png",
  puerto_vargas: "/assets/art/racer-05.png",
  puerto_viejo: "/assets/art/racer-09.png",
  punta_cocles: "/assets/art/racer-06.png",
  siquirres: "/assets/art/racer-07.png",
  bribri: "/assets/art/racer-11.png",
  manzanillo: "/assets/art/racer-08.png",
  sixaola: "/assets/art/racer-03.png",
  hitoy: "/assets/art/racer-10.png",
  tortuguero: "/assets/art/racer-12.png",
  punta_mona: "/assets/art/racer-13.png",
};

export const STOP_DIALOGS = {
  limon: "notas",
  cahuita: "mark-01",
  puerto_viejo: "mark-02",
  tortuguero: "mark-05",
  siquirres: "mark-06",
  bribri: "mark-08",
};

export function edgeKey(a, b) {
  return [a, b].sort().join("|");
}

export const EDGE_MODES = {
  [edgeKey("moin", "tortuguero")]: "canal",
  [edgeKey("la_pavona", "tortuguero")]: "canal",
  [edgeKey("limon", "isla_uvita")]: "boat",
  [edgeKey("penshurt", "hitoy")]: "trail",
  [edgeKey("manzanillo", "punta_mona")]: "trail",
};

export function getEdgeMode(a, b) {
  return EDGE_MODES[edgeKey(a, b)] || "road";
}

export const PLACES = [
  {
    id: "limon",
    name: t("Limón centro", "Limón town"),
    heading: t("desde Limón", "from Limón"),
    trackLabel: t("Desde Limón centro", "From Limón town"),
    routeNote: t("Buseta o auto por la 36 y 32", "Bus or car via Routes 36 & 32"),
    lat: 9.991,
    lon: -83.035,
    roadGateway: true,
  },
  {
    id: "san_jose",
    name: "San José",
    heading: t("desde San José", "from San José"),
    trackLabel: t("Desde San José", "From San José"),
    routeNote: t("Ruta 32 hacia el Caribe", "Route 32 east to the Caribbean"),
    lat: 9.928,
    lon: -84.09,
    roadGateway: true,
  },
  {
    id: "cahuita",
    name: "Cahuita",
    heading: t("desde Cahuita", "from Cahuita"),
    trackLabel: t("Desde Cahuita", "From Cahuita"),
    routeNote: t("Caribe Sur por la 36 y 256", "South Caribbean via Routes 36 & 256"),
    lat: 9.735,
    lon: -82.856,
    roadGateway: true,
  },
  {
    id: "puerto_viejo",
    name: "Puerto Viejo",
    heading: t("desde Puerto Viejo", "from Puerto Viejo"),
    trackLabel: t("Desde Puerto Viejo", "From Puerto Viejo"),
    routeNote: t("Caribe Sur por la 256 y 36", "South Caribbean via Routes 256 & 36"),
    lat: 9.656,
    lon: -82.755,
    roadGateway: true,
  },
  {
    id: "siquirres",
    name: "Siquirres",
    heading: t("desde Siquirres", "from Siquirres"),
    trackLabel: t("Desde Siquirres", "From Siquirres"),
    routeNote: t("Ruta 32 hacia la costa", "Route 32 down to the coast"),
    lat: 10.1,
    lon: -83.507,
    roadGateway: true,
  },
  {
    id: "guapiles",
    name: "Guápiles",
    heading: t("desde Guápiles", "from Guápiles"),
    trackLabel: t("Desde Guápiles", "From Guápiles"),
    routeNote: t("Ruta 32 y desvío a La Pavona", "Route 32 & La Pavona turnoff"),
    lat: 10.217,
    lon: -83.788,
    roadGateway: true,
  },
  {
    id: "cartago",
    name: "Cartago",
    heading: t("desde Cartago", "from Cartago"),
    trackLabel: t("Desde Cartago", "From Cartago"),
    routeNote: t("Ruta 10 por Turrialba", "Route 10 through Turrialba"),
    lat: 9.864,
    lon: -83.919,
    roadGateway: true,
  },
  {
    id: "turrialba",
    name: "Turrialba",
    heading: t("desde Turrialba", "from Turrialba"),
    trackLabel: t("Desde Turrialba", "From Turrialba"),
    routeNote: t("Ruta 10 hacia Siquirres", "Route 10 toward Siquirres"),
    lat: 9.904,
    lon: -83.683,
    roadGateway: true,
  },
  {
    id: "heredia",
    name: "Heredia",
    heading: t("desde Heredia", "from Heredia"),
    trackLabel: t("Desde Heredia", "From Heredia"),
    routeNote: t("Ruta 32 por Zurquí", "Route 32 via Zurquí pass"),
    lat: 10.002,
    lon: -84.117,
    roadGateway: true,
  },
  {
    id: "alajuela",
    name: "Alajuela (SJO)",
    heading: t("desde Alajuela", "from Alajuela"),
    trackLabel: t("Desde Alajuela (SJO)", "From Alajuela (SJO)"),
    routeNote: t("Valle Central hacia Ruta 32", "Central Valley onto Route 32"),
    lat: 9.994,
    lon: -84.209,
    roadGateway: true,
  },
  {
    id: "matina",
    name: "Matina",
    heading: t("desde Matina", "from Matina"),
    trackLabel: t("Desde Matina", "From Matina"),
    routeNote: t("Ruta 32 hacia Limón y Siquirres", "Route 32 between Limón & Siquirres"),
    lat: 10.08,
    lon: -83.285,
    roadGateway: true,
  },
  {
    id: "puerto_vargas",
    name: "Puerto Vargas",
    heading: t("desde Puerto Vargas", "from Puerto Vargas"),
    trackLabel: t("Desde Puerto Vargas", "From Puerto Vargas"),
    routeNote: t("Ruta 36 y Parque Cahuita", "Route 36 & Cahuita National Park"),
    lat: 9.72,
    lon: -82.82,
    roadGateway: true,
  },
  {
    id: "punta_cocles",
    name: "Punta Cocles",
    heading: t("desde Punta Cocles", "from Punta Cocles"),
    trackLabel: t("Desde Punta Cocles", "From Punta Cocles"),
    routeNote: t("Ruta 256 en Caribe Sur", "Route 256 along South Caribbean"),
    lat: 9.648,
    lon: -82.725,
    roadGateway: true,
  },
  {
    id: "manzanillo",
    name: "Manzanillo",
    heading: t("desde Manzanillo", "from Manzanillo"),
    trackLabel: t("Desde Manzanillo", "From Manzanillo"),
    routeNote: t("Final de la 256 hacia el norte", "End of Route 256 heading north"),
    lat: 9.633,
    lon: -82.655,
    roadGateway: true,
  },
  {
    id: "bribri",
    name: "Bribri",
    heading: t("desde Bribri", "from Bribri"),
    trackLabel: t("Desde Bribri", "From Bribri"),
    routeNote: t("Ruta 36 hacia costa y Sixaola", "Route 36 toward coast & Sixaola"),
    lat: 9.626,
    lon: -82.835,
    roadGateway: true,
  },
  {
    id: "sixaola",
    name: "Sixaola",
    heading: t("desde Sixaola", "from Sixaola"),
    trackLabel: t("Desde Sixaola", "From Sixaola"),
    routeNote: t("Frontera sur por Bribri y la 36", "Southern border via Bribri & Route 36"),
    lat: 9.507,
    lon: -82.615,
    roadGateway: true,
  },
  {
    id: "tortuguero",
    name: "Tortuguero",
    heading: t("desde Tortuguero", "from Tortuguero"),
    trackLabel: t("Desde Tortuguero", "From Tortuguero"),
    routeNote: t("Lancha a La Pavona o canales a Moín", "Boat to La Pavona or canals to Moín"),
    lat: 10.541,
    lon: -83.503,
    roadGateway: false,
  },
  {
    id: "hitoy",
    name: "Hitoy Cerere",
    heading: t("desde Hitoy Cerere", "from Hitoy Cerere"),
    trackLabel: t("Desde Hitoy Cerere", "From Hitoy Cerere"),
    routeNote: t("Camino de montaña a Penshurt y la 36", "Mountain road to Penshurt & Route 36"),
    lat: 9.671,
    lon: -83.027,
    roadGateway: false,
  },
  {
    id: "punta_mona",
    name: "Punta Mona",
    heading: t("desde Punta Mona", "from Punta Mona"),
    trackLabel: t("Desde Punta Mona", "From Punta Mona"),
    routeNote: t("Sendero o bote hacia Manzanillo", "Coastal trail or boat to Manzanillo"),
    lat: 9.63,
    lon: -82.615,
    roadGateway: false,
  },
  {
    id: "isla_uvita",
    name: "Isla Uvita",
    heading: t("desde Isla Uvita", "from Isla Uvita"),
    trackLabel: t("Desde Isla Uvita", "From Isla Uvita"),
    routeNote: t("Lancha a Limón centro y enlace", "Boat to downtown Limón & road link"),
    lat: 9.993,
    lon: -83.012,
    roadGateway: false,
  },
];

const ADJACENCY = new Map();
for (const [a, b, minutes] of EDGES) {
  if (!ADJACENCY.has(a)) ADJACENCY.set(a, []);
  if (!ADJACENCY.has(b)) ADJACENCY.set(b, []);
  ADJACENCY.get(a).push([b, minutes]);
  ADJACENCY.get(b).push([a, minutes]);
}

const rad = (degrees) => (degrees * Math.PI) / 180;

export function distanceKm(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export function formatCompactTime(minutes, { isOrigin = false } = {}) {
  const rounded = Math.max(0, Math.round(minutes));
  if (isOrigin && rounded === 0) return t("Aquí", "Here");
  if (rounded === 0) return "0 min";
  if (rounded < 60) return `${rounded} min`;
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (mins === 0) return `${hours} h`;
  return `${hours}h ${String(mins).padStart(2, "0")}m`;
}

function runDijkstra(startNode, extraEdges = []) {
  const dist = new Map([[startNode, 0]]);
  const prev = new Map();
  const visited = new Set();
  const queue = [startNode];

  const neighborsOf = (node) => {
    const base = ADJACENCY.get(node) || [];
    return node === startNode && extraEdges.length ? [...base, ...extraEdges] : base;
  };

  while (queue.length) {
    let bestIndex = 0;
    for (let i = 1; i < queue.length; i += 1) {
      if ((dist.get(queue[i]) ?? Infinity) < (dist.get(queue[bestIndex]) ?? Infinity)) {
        bestIndex = i;
      }
    }
    const [current] = queue.splice(bestIndex, 1);
    if (visited.has(current)) continue;
    visited.add(current);

    const baseDist = dist.get(current) ?? Infinity;
    for (const [next, weight] of neighborsOf(current)) {
      if (visited.has(next)) continue;
      const candidate = baseDist + weight;
      if (candidate < (dist.get(next) ?? Infinity)) {
        dist.set(next, candidate);
        prev.set(next, current);
        queue.push(next);
      }
    }
  }

  const times = {};
  const paths = {};
  for (const stop of STOPS) {
    times[stop.id] = dist.get(stop.id) ?? 0;
    const chain = [];
    let cur = stop.id;
    while (cur !== undefined) {
      chain.unshift(cur);
      if (cur === startNode) break;
      cur = prev.get(cur);
    }
    paths[stop.id] = chain[0] === startNode ? chain : [stop.id];
  }
  return { times, paths };
}

export function computeTimesFromNode(nodeId) {
  return runDijkstra(nodeId).times;
}

export function computeRoutesFromNode(nodeId) {
  return runDijkstra(nodeId);
}

export function computeTimesFromCoords(lat, lon) {
  const point = { lat, lon };
  const rankedAll = PLACES.map((place) => ({ place, km: distanceKm(point, place) })).sort(
    (a, b) => a.km - b.km
  );

  const closest = rankedAll[0];
  const snapLimit = closest.place.id === "tortuguero" ? 8 : 6;
  if (closest.km <= snapLimit) {
    const routed = runDijkstra(closest.place.id);
    return {
      status: "matched",
      origin: {
        ...closest.place,
        coords: { lat: closest.place.lat, lon: closest.place.lon },
      },
      times: routed.times,
      paths: routed.paths,
      coords: { lat: closest.place.lat, lon: closest.place.lon },
      distanceKm: closest.km,
    };
  }

  const gateways = rankedAll.filter((entry) => entry.place.roadGateway).slice(0, 3);
  const nearest = gateways[0];
  if (nearest.km > 260) {
    return {
      status: "too-far",
      distanceKm: nearest.km,
      viaPlace: nearest.place,
    };
  }

  const estimateRoadMinutes = (km) =>
    Math.max(10, Math.round((((km * 1.32) / 52) * 60) / 5) * 5);

  const virtualEdges = gateways.map((entry) => [
    entry.place.id,
    estimateRoadMinutes(entry.km),
  ]);
  const extraMinutes = virtualEdges[0][1];
  const routed = runDijkstra("__gps__", virtualEdges);

  return {
    status: "estimated",
    origin: {
      id: "gps",
      name: t("Tu ubicación", "Your location"),
      heading: t("desde tu punto", "from your spot"),
      trackLabel: t("Desde tu ubicación", "From your location"),
      routeNote: isEn
        ? `Via ${nearest.place.name}, road estimate`
        : `Vía ${nearest.place.name}, estimado por carretera`,
      coords: { lat, lon },
    },
    times: routed.times,
    paths: routed.paths,
    coords: { lat, lon },
    viaPlace: nearest.place,
    extraMinutes,
    distanceKm: nearest.km,
  };
}

export function getPlaceById(id) {
  return PLACES.find((place) => place.id === id) || null;
}

export function getNodeCoords(id) {
  const item =
    PLACES.find((p) => p.id === id) ||
    STOPS.find((s) => s.id === id) ||
    JUNCTIONS.find((j) => j.id === id);
  return item ? { lat: item.lat, lon: item.lon } : null;
}
