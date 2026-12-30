// Prints the gzipped size of the home page's JavaScript from the production build:
// what the first load needs, and what is fetched later (the 3D ring's chunk).
//
//   pnpm build && pnpm size
//
// "First load" is every script the prerendered home page's HTML names. "Lazy" is every
// other script in the build that no prerendered page names — today that is the scene
// (three.js, R3F, drei, postprocessing), loaded by `next/dynamic` in RingStage.
// Compare runs with each other; other tools gzip and count differently.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const build = ".next";
const pages = join(build, "server", "app");
const chunks = join(build, "static", "chunks");

/** Script paths (under `_next/`) named anywhere in an HTML file: tags and the RSC payload. */
const scriptsIn = (html) =>
  new Set([...html.matchAll(/static\/chunks\/[^"'\\?\s]+\.js/g)].map((match) => match[0]));

let home;
const named = new Set();
try {
  for (const file of readdirSync(pages).filter((name) => name.endsWith(".html"))) {
    const scripts = scriptsIn(readFileSync(join(pages, file), "utf8"));
    if (file === "index.html") home = scripts;
    for (const script of scripts) named.add(script);
  }
} catch {
  console.error("No production build found. Run `pnpm build` first.");
  process.exit(1);
}
if (!home) {
  console.error(`${join(pages, "index.html")} is missing: is the home page still static?`);
  process.exit(1);
}

const gzipped = (path) => gzipSync(readFileSync(join(build, path))).length;
const total = (paths) => paths.reduce((sum, path) => sum + gzipped(path), 0);
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

const firstLoad = [...home];
const lazy = readdirSync(chunks, { recursive: true })
  .filter((name) => name.endsWith(".js"))
  .map((name) => `static/chunks/${name}`)
  .filter((path) => !named.has(path));

console.log(
  `First load: ${total(firstLoad)} bytes gzipped (${kb(total(firstLoad))}), ${firstLoad.length} files`,
);
console.log(`Lazy:       ${total(lazy)} bytes gzipped (${kb(total(lazy))}), ${lazy.length} files`);
for (const path of lazy) console.log(`  ${path}  ${kb(gzipped(path))}`);
