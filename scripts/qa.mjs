import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const problems = [];
const read = (file) => readFileSync(join(root, file), "utf8");
const walk = (dir) => readdirSync(join(root, dir)).flatMap((name) => {
  const path = join(dir, name);
  return statSync(join(root, path)).isDirectory() ? walk(path) : [path];
});

const art = [
  "hero-desktop.png", "hero-tablet.png", "hero-mobile.png",
  "feature-1a.png", "feature-1b.png", "feature-2a.png", "feature-2b.png", "feature-3a.png", "feature-3b.png",
  "demo-1.png", "demo-2.png", "demo-3.png",
  "fleet-0.png", "fleet-1.png", "fleet-2.png", "fleet-3.png",
  "jetty.png", "jetty-lit.png",
  ...Array.from({ length: 13 }, (_, i) => `racer-${String(i + 1).padStart(2, "0")}.png`),
  ...Array.from({ length: 8 }, (_, i) => `mark-${String(i + 1).padStart(2, "0")}.png`),
  ...Array.from({ length: 8 }, (_, i) => `mark-${String(i + 1).padStart(2, "0")}-sheet.png`),
  "logo-light.png", "logo-dark.png", "seal.png",
  "logo-muni-limon.png", "logo-wolaba.png", "logo-muni-talamanca.png",
  "lake-1.png", "lake-2.png", "lake-3.png",
];
const fonts = [
  "bricolage-grotesque-latin.woff2", "instrument-sans-latin.woff2",
  "ibm-plex-mono-400.woff2", "ibm-plex-mono-500.woff2",
  "silkscreen-latin-400-normal.woff2", "silkscreen-latin-700-normal.woff2",
  "pixelify-sans-latin.woff2", "pixelify-sans-latin-ext.woff2",
];

for (const file of art) if (!existsSync(join(root, "public/assets/art", file))) problems.push(`missing art: ${file}`);
for (const file of fonts) if (!existsSync(join(root, "public/assets/fonts", file))) problems.push(`missing font: ${file}`);
for (const file of ["public/og.jpg", "public/favicon.svg"]) if (!existsSync(join(root, file))) problems.push(`missing: ${file}`);

const htmlDocs = [
  { file: "index.html", expectedLang: 'lang="es-CR"' },
  { file: "en/index.html", expectedLang: 'lang="en"' },
];

const textFiles = [
  "index.html",
  ...(existsSync(join(root, "en/index.html")) ? ["en/index.html"] : []),
  "README.md",
  "package.json",
  ...walk("src").filter((f) => /\.(css|js|json)$/.test(f)),
  ...walk("docs").filter((f) => /\.(md|txt)$/.test(f)),
];
for (const file of textFiles) {
  const text = read(file);
  if (text.includes("\u00b7")) problems.push(`middle dot in ${file}`);
}

const refs = new Set();
const ignoredRoutes = new Set(["/es", "/es/", "/en", "/en/"]);

for (const { file, expectedLang } of htmlDocs) {
  if (!existsSync(join(root, file))) {
    problems.push(`missing html: ${file}`);
    continue;
  }
  const html = read(file);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  for (const id of new Set(ids)) {
    if (ids.filter((item) => item === id).length > 1) problems.push(`duplicate id in ${file}: ${id}`);
  }
  if (!html.includes(expectedLang)) problems.push(`${file} is missing ${expectedLang}`);

  for (const match of html.matchAll(/(?:src|href|srcset)="([^"]+)"/g)) {
    for (const part of match[1].split(",")) {
      const url = part.trim().split(/\s+/)[0];
      if (url.startsWith("/")) refs.add(url);
    }
  }
}

for (const file of walk("src").filter((f) => f.endsWith(".css"))) {
  for (const match of read(file).matchAll(/url\("?([^")]+)"?\)/g)) {
    if (match[1].startsWith("/")) refs.add(match[1]);
  }
}
for (const url of refs) {
  if (url.startsWith("//") || url.startsWith("/src/") || ignoredRoutes.has(url)) continue;
  const path = join(root, "public", url.replace(/^\//, "").split("?")[0]);
  if (!existsSync(path)) problems.push(`broken reference: ${url}`);
}

// Directory photos are referenced from the data files, not from HTML or CSS.
for (const file of walk("src/data").filter((f) => f.endsWith(".json"))) {
  let data;
  try {
    data = JSON.parse(read(file));
  } catch {
    problems.push(`invalid json: ${file}`);
    continue;
  }
  for (const item of data.listings || []) {
    const src = item.image?.src;
    if (!src) continue;
    if (!existsSync(join(root, "public", src.replace(/^\//, "")))) problems.push(`missing photo: ${src} (${item.id})`);
    if (!item.image.alt_es || !item.image.alt_en) problems.push(`photo without bilingual alt: ${item.id}`);
    for (const frame of item.image.pixel?.frames || []) {
      if (!existsSync(join(root, "public", frame.replace(/^\//, "")))) problems.push(`missing pixel frame: ${frame} (${item.id})`);
    }
  }
}

console.log(`Checked ${art.length} art files, ${fonts.length} fonts, ${textFiles.length} text files, ${refs.size} local references.`);
if (problems.length) {
  console.error(`Found ${problems.length} problem(s):`);
  problems.forEach((problem) => console.error(`- ${problem}`));
  process.exitCode = 1;
} else {
  console.log("All checks passed.");
}
