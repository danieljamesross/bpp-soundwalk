import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";

export default defineConfig([
  globalIgnores([
    // CI tooling output
    ".lighthouseci/**",
    "test-results/**",
    "playwright-report/**",
  ]),
  js.configs.recommended,
  {
    // The app: plain ES modules in the browser.
    files: ["public/js/**/*.js"],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ["public/sw.js"],
    languageOptions: { globals: globals.serviceworker },
  },
  {
    // Scripts and config run in Node.
    files: ["scripts/**", "*.{js,mjs,cjs}"],
    languageOptions: { globals: globals.node },
  },
]);
