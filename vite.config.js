import { defineConfig } from "vite";
import { dirname, relative, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { readdirSync, statSync, writeFileSync } from "node:fs";
import { swSource } from "./scripts/sw-template.mjs";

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

// Writes dist/sw.js once the build is on disk, so the offline shell lists the
// hashed asset names of this exact build instead of a hand-kept copy.
function pwaPlugin() {
  let outDir = resolve(rootDir, "dist");
  const skip = new Set(["sw.js", "404.html", "og.jpg", "robots.txt", "sitemap.xml"]);

  const walk = (dir) =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? walk(path) : [path];
    });

  return {
    name: "casa-limon-pwa",
    apply: "build",
    configResolved(config) {
      outDir = resolve(rootDir, config.build.outDir);
    },
    closeBundle() {
      const precache = walk(outDir)
        .map((file) => relative(outDir, file).replace(/\\/g, "/"))
        .filter((file) => !skip.has(file) && !file.startsWith("assets/directory/"))
        .map((file) => (file === "index.html" ? "/" : file === "en/index.html" ? "/en" : `/${file}`))
        .sort();
      const version = createHash("sha1").update(precache.join("\n")).digest("hex").slice(0, 10);
      writeFileSync(join(outDir, "sw.js"), swSource({ version, precache }));
      console.log(`\n  sw.js   ${precache.length} urls precached as casa-limon-${version}\n`);
    },
  };
}

export default defineConfig({
  plugins: [localeRewritePlugin(), pwaPlugin()],
  build: {
    rollupOptions: {
      input: {
        es: resolve(rootDir, "index.html"),
        en: resolve(rootDir, "en/index.html"),
      },
    },
  },
});
