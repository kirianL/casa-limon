/* Build-time static extractor: fetches real Costa Rica / Limón coastline,
 * protected parks and highway geometry from Natural Earth, OpenStreetMap
 * Nominatim and OSRM, simplifies coordinates, and writes src/data/limon-geo.json.
 */

import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { EDGES, edgeKey, getEdgeMode, getNodeCoords } from "../src/js/race-routes.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT_FILE = resolve(ROOT, "src/data/limon-geo.json");
const UA = { "User-Agent": "CasaLimon-Editorial-Map/1.0" };

const BBOX = {
  minLon: -86.2,
  maxLon: -81.5,
  minLat: 8.0,
  maxLat: 11.4,
};

const WATER_ROUTES = {
  [edgeKey("moin", "tortuguero")]: [
    [-83.076, 10.004],
    [-83.112, 10.068],
    [-83.176, 10.14],
    [-83.245, 10.212],
    [-83.338, 10.296],
    [-83.385, 10.354],
    [-83.428, 10.418],
    [-83.465, 10.478],
    [-83.503, 10.541],
  ],
  [edgeKey("la_pavona", "tortuguero")]: [
    [-83.621, 10.491],
    [-83.592, 10.51],
    [-83.556, 10.522],
    [-83.524, 10.528],
    [-83.503, 10.541],
  ],
  [edgeKey("limon", "isla_uvita")]: [
    [-83.035, 9.991],
    [-83.012, 9.993],
  ],
  [edgeKey("manzanillo", "punta_mona")]: [
    [-82.655, 9.633],
    [-82.642, 9.636],
    [-82.628, 9.635],
    [-82.615, 9.63],
  ],
};

const PARK_QUERIES = [
  { id: "tortuguero", name: "Parque Nacional Tortuguero", query: "Parque Nacional Tortuguero, Costa Rica" },
  { id: "cahuita", name: "Parque Nacional Cahuita", query: "Parque Nacional Cahuita, Costa Rica" },
  { id: "manzanillo", name: "Refugio Gandoca-Manzanillo", query: "Gandoca Manzanillo, Limon, Costa Rica" },
  { id: "hitoy", name: "Reserva Hitoy Cerere", query: "Reserva Biologica Hitoy Cerere, Costa Rica" },
  { id: "la_amistad", name: "Parque Internacional La Amistad", query: "Parque Internacional La Amistad, Limon, Costa Rica" },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const roundCoord = ([lon, lat]) => [Math.round(lon * 10000) / 10000, Math.round(lat * 10000) / 10000];

function ringOverlapsBBox(ring, bbox) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of ring) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return maxX >= bbox.minLon && minX <= bbox.maxLon && maxY >= bbox.minLat && minY <= bbox.maxLat;
}

function intersectX(a, b, x) {
  const dx = b[0] - a[0];
  if (Math.abs(dx) < 1e-12) return [x, a[1]];
  const t = (x - a[0]) / dx;
  return [x, a[1] + t * (b[1] - a[1])];
}

function intersectY(a, b, y) {
  const dy = b[1] - a[1];
  if (Math.abs(dy) < 1e-12) return [a[0], y];
  const t = (y - a[1]) / dy;
  return [a[0] + t * (b[0] - a[0]), y];
}

function clipPolygonBBox(ring, bbox) {
  let pts = ring.slice();
  if (
    pts.length >= 2 &&
    pts[0][0] === pts[pts.length - 1][0] &&
    pts[0][1] === pts[pts.length - 1][1]
  ) {
    pts.pop();
  }
  const clippers = [
    { inside: (p) => p[0] >= bbox.minLon, intersect: (a, b) => intersectX(a, b, bbox.minLon) },
    { inside: (p) => p[0] <= bbox.maxLon, intersect: (a, b) => intersectX(a, b, bbox.maxLon) },
    { inside: (p) => p[1] >= bbox.minLat, intersect: (a, b) => intersectY(a, b, bbox.minLat) },
    { inside: (p) => p[1] <= bbox.maxLat, intersect: (a, b) => intersectY(a, b, bbox.maxLat) },
  ];
  for (const edge of clippers) {
    if (!pts.length) return [];
    const input = pts;
    pts = [];
    let prev = input[input.length - 1];
    for (const curr of input) {
      if (edge.inside(curr)) {
        if (!edge.inside(prev)) pts.push(edge.intersect(prev, curr));
        pts.push(curr);
      } else if (edge.inside(prev)) {
        pts.push(edge.intersect(prev, curr));
      }
      prev = curr;
    }
  }
  return pts;
}

function sqSegDist(p, a, b) {
  let x = a[0];
  let y = a[1];
  let dx = b[0] - x;
  let dy = b[1] - y;
  if (dx !== 0 || dy !== 0) {
    const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy);
    if (t > 1) {
      x = b[0];
      y = b[1];
    } else if (t > 0) {
      x += dx * t;
      y += dy * t;
    }
  }
  dx = p[0] - x;
  dy = p[1] - y;
  return dx * dx + dy * dy;
}

function simplifyChain(pts, sqTol) {
  if (pts.length <= 2) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [first, last] = stack.pop();
    let maxDist = 0;
    let index = -1;
    for (let i = first + 1; i < last; i += 1) {
      const d = sqSegDist(pts[i], pts[first], pts[last]);
      if (d > maxDist) {
        index = i;
        maxDist = d;
      }
    }
    if (maxDist > sqTol && index !== -1) {
      keep[index] = 1;
      stack.push([first, index], [index, last]);
    }
  }
  const out = [];
  for (let i = 0; i < pts.length; i += 1) {
    if (keep[i]) out.push(roundCoord(pts[i]));
  }
  return out;
}

function simplifyRing(ring, tol) {
  if (ring.length < 4) return ring.map(roundCoord);
  const sqTol = tol * tol;
  let maxD = -1;
  let split = 1;
  for (let i = 1; i < ring.length; i += 1) {
    const dx = ring[i][0] - ring[0][0];
    const dy = ring[i][1] - ring[0][1];
    const d = dx * dx + dy * dy;
    if (d > maxD) {
      maxD = d;
      split = i;
    }
  }
  const firstHalf = simplifyChain(ring.slice(0, split + 1), sqTol);
  const secondHalf = simplifyChain([...ring.slice(split), ring[0]], sqTol);
  const merged = [...firstHalf.slice(0, -1), ...secondHalf.slice(0, -1)];
  return dedupeAdjacent(merged);
}

function dedupeAdjacent(pts) {
  const out = [];
  for (const p of pts) {
    const prev = out[out.length - 1];
    if (!prev || prev[0] !== p[0] || prev[1] !== p[1]) out.push(p);
  }
  if (out.length > 2 && out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1]) {
    out.pop();
  }
  return out;
}

function extractOuterRings(geometry) {
  if (!geometry) return [];
  if (geometry.type === "Polygon" && geometry.coordinates?.length) {
    return [geometry.coordinates[0]];
  }
  if (geometry.type === "MultiPolygon" && geometry.coordinates?.length) {
    return geometry.coordinates.map((poly) => poly[0]).filter(Boolean);
  }
  return [];
}

function processPolygons(rings, tol) {
  const result = [];
  for (const ring of rings) {
    if (!ringOverlapsBBox(ring, BBOX)) continue;
    const clipped = clipPolygonBBox(ring, BBOX);
    if (clipped.length < 3) continue;
    const simplified = simplifyRing(clipped, tol);
    if (simplified.length >= 3) result.push(simplified);
  }
  return result;
}

async function fetchJson(url, headers = UA) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function main() {
  console.log("Fetching Natural Earth 10m land...");
  const neLand = await fetchJson(
    "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_land.geojson"
  );
  const landRings = [];
  for (const feature of neLand.features || []) {
    landRings.push(...extractOuterRings(feature.geometry));
  }
  const land = processPolygons(landRings, 0.002);
  console.log(`Land polygons: ${land.length}`);

  await sleep(300);
  console.log("Fetching Costa Rica polygon from Nominatim...");
  const crData = await fetchJson(
    "https://nominatim.openstreetmap.org/search?country=Costa+Rica&format=geojson&polygon_geojson=1&polygon_threshold=0.0025&limit=1"
  );
  const costaRica = processPolygons(extractOuterRings(crData.features?.[0]?.geometry), 0.0025);
  console.log(`Costa Rica polygons: ${costaRica.length}`);

  await sleep(1100);
  console.log("Fetching Limon province polygon from Nominatim...");
  const limonData = await fetchJson(
    "https://nominatim.openstreetmap.org/search?state=Limon&country=Costa+Rica&format=geojson&polygon_geojson=1&polygon_threshold=0.0015&limit=1"
  );
  const limon = processPolygons(extractOuterRings(limonData.features?.[0]?.geometry), 0.0018);
  console.log(`Limon province polygons: ${limon.length}`);

  const parks = [];
  for (const item of PARK_QUERIES) {
    await sleep(1100);
    try {
      const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(item.query)}&format=geojson&polygon_geojson=1&polygon_threshold=0.0015&limit=1`;
      const data = await fetchJson(url);
      const geom = data.features?.[0]?.geometry;
      const rings = processPolygons(extractOuterRings(geom), 0.0018);
      console.log(`Park ${item.id}: type=${geom?.type || "none"}, rings=${rings.length}`);
      if (rings.length) parks.push({ id: item.id, name: item.name, rings });
    } catch (err) {
      console.warn(`Park ${item.id} failed: ${err.message}`);
    }
  }

  console.log("Fetching OSRM road geometries for graph edges...");
  const routes = {};
  for (const [aId, bId] of EDGES) {
    const key = edgeKey(aId, bId);
    const mode = getEdgeMode(aId, bId);
    if (WATER_ROUTES[key]) {
      routes[key] = { mode, coords: WATER_ROUTES[key].map(roundCoord) };
      continue;
    }
    const a = getNodeCoords(aId);
    const b = getNodeCoords(bId);
    if (!a || !b) {
      throw new Error(`Missing coordinates for edge ${aId} <-> ${bId}`);
    }
    await sleep(220);
    let coords = null;
    try {
      const url = `https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=simplified&geometries=geojson`;
      const data = await fetchJson(url);
      const rawCoords = data.routes?.[0]?.geometry?.coordinates;
      if (Array.isArray(rawCoords) && rawCoords.length >= 2) {
        const simplified = dedupeAdjacent(simplifyChain(rawCoords, 0.0022 * 0.0022));
        if (simplified.length >= 2) coords = simplified;
      }
    } catch (err) {
      console.warn(`OSRM fallback on ${key}: ${err.message}`);
    }
    if (!coords) {
      coords = [roundCoord([a.lon, a.lat]), roundCoord([b.lon, b.lat])];
    }
    routes[key] = { mode, coords };
  }

  const islaUvita = [
    [
      [-83.0155, 9.9942],
      [-83.011, 9.9958],
      [-83.0085, 9.9932],
      [-83.0102, 9.9906],
      [-83.0145, 9.9912],
    ],
  ];

  const payload = {
    meta: {
      sources: [
        "Natural Earth 10m Land (Public Domain)",
        "OpenStreetMap Nominatim (ODbL)",
        "OSRM Routing (OpenStreetMap ODbL)",
      ],
      generated: "2026-12-16",
    },
    bbox: BBOX,
    land,
    costaRica,
    limon,
    islaUvita,
    parks,
    routes,
  };

  const json = JSON.stringify(payload);
  if (json.includes("\u00b7")) throw new Error("Unexpected middle dot U+00B7 in generated JSON");
  writeFileSync(OUT_FILE, json, "utf8");
  console.log(
    `Wrote ${OUT_FILE} (${(Buffer.byteLength(json, "utf8") / 1024).toFixed(1)} KB): ` +
      `land=${land.length}, costaRica=${costaRica.length}, limon=${limon.length}, parks=${parks.length}, routes=${Object.keys(routes).length}/${EDGES.length}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
