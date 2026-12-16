import { defineConfig } from "vite";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = dirname(fileURLToPath(import.meta.url));

function localeRewritePlugin() {
  const rewrite = (req, _res, next) => {
    if (!req.url) return next();
    const [pathname, search = ""] = req.url.split("?");
    const q = search ? `?${search}` : "";
    if (pathname === "/es" || pathname === "/es/") {
      req.url = `/index.html${q}`;
    } else if (pathname === "/en" || pathname === "/en/") {
      req.url = `/en/index.html${q}`;
    }
    next();
  };
  return {
    name: "casa-limon-locale-rewrite",
    configureServer(server) {
      server.middlewares.use(rewrite);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite);
    },
  };
}

export default defineConfig({
  plugins: [localeRewritePlugin()],
  build: {
    rollupOptions: {
      input: {
        es: resolve(rootDir, "index.html"),
        en: resolve(rootDir, "en/index.html"),
      },
    },
  },
});
