// Builds the site into dist/: the static files in public/, plus the app and
// service worker compiled from src/ by esbuild.
// Usage: node scripts/build.mjs [--watch]
import { cp, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const root = new URL("../", import.meta.url);
const watch = process.argv.includes("--watch");

/** @type {import("esbuild").BuildOptions} */
const common = {
  absWorkingDir: fileURLToPath(root),
  bundle: true,
  minify: true,
  sourcemap: true,
  // Safari 15 is the oldest browser with everything the app uses (<dialog>).
  target: ["es2020", "safari15"],
  logLevel: "info",
};

/** @type {import("esbuild").BuildOptions[]} */
const builds = [
  // The app, a module script (index.html loads js/app.js).
  {
    ...common,
    entryPoints: ["src/app/main.ts"],
    outfile: "dist/js/app.js",
    format: "esm",
  },
  // A classic script, as it is registered.
  {
    ...common,
    entryPoints: ["src/worker/sw.ts"],
    outfile: "dist/sw.js",
    format: "iife",
  },
];

await rm(new URL("dist/", root), { recursive: true, force: true });
await cp(new URL("public/", root), new URL("dist/", root), { recursive: true });

if (watch) {
  // Rebuilds the scripts on change; public/ is copied only at the start.
  for (const options of builds) await (await esbuild.context(options)).watch();
} else {
  await Promise.all(builds.map((options) => esbuild.build(options)));
}
