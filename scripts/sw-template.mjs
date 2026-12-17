// Source of dist/sw.js. vite.config.js writes it at the end of every build
// with the real, hashed file names of that build. Keep it dependency free:
// a service worker is served as-is and cannot import the app bundle.
export function swSource({ version, precache }) {
  return `/* Casa Limón offline shell. Generated at build time from scripts/sw-template.mjs. */
const VERSION = ${JSON.stringify(version)};
const CACHE = \`casa-limon-\${VERSION}\`;
const PRECACHE = ${JSON.stringify(precache, null, 2)};

const SHELL_ES = ["/", "/es", "/es/", "/index.html"];
const SHELL_EN = ["/en", "/en/", "/en/index.html"];
const TIMEOUT_MS = 4000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // allSettled: one missing file must not block the whole install.
      await Promise.allSettled(PRECACHE.map((url) => cache.add(url)));
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.map((key) => (key.startsWith("casa-limon-") && key !== CACHE ? caches.delete(key) : null))
      );
      await self.clients.claim();
    })()
  );
});

const fetchWithTimeout = async (request, ms) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(request, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

const shellFor = (path) => (path.startsWith("/en") ? [...SHELL_EN, ...SHELL_ES] : [...SHELL_ES, ...SHELL_EN]);

async function offlineShell(request) {
  const cache = await caches.open(CACHE);
  const direct = await cache.match(request, { ignoreSearch: true });
  if (direct) return direct;
  for (const url of shellFor(new URL(request.url).pathname)) {
    const hit = await cache.match(url);
    if (hit) return hit;
  }
  return new Response("", { status: 503, statusText: "Offline" });
}

async function navigate(request) {
  try {
    const response = await fetchWithTimeout(request, TIMEOUT_MS);
    if (response && response.ok) {
      // Keep the page as a fresh offline copy, but never store ?plan= variants.
      if (!request.url.includes("?")) {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy));
      }
      return response;
    }
    throw new Error(\`HTTP \${response && response.status}\`);
  } catch {
    return offlineShell(request);
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((response) => {
      if (response && response.status === 200 && response.type === "basic") {
        cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => null);
  return cached || (await network) || Response.error();
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.headers.has("range")) return;
  if (request.mode === "navigate") {
    event.respondWith(navigate(request));
    return;
  }
  event.respondWith(staleWhileRevalidate(request));
});
`;
}
