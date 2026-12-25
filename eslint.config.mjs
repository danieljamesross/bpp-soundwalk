import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores([
    // Build and CI tooling output
    "dist/**",
    ".lighthouseci/**",
    "test-results/**",
    "playwright-report/**",
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    // The app runs in the browser.
    files: ["src/app/**"],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ["src/worker/**"],
    languageOptions: { globals: globals.serviceworker },
  },
  {
    // Scripts, tests and config run in Node.
    files: ["scripts/**", "tests/**", "*.{js,mjs,cjs,ts}"],
    languageOptions: { globals: globals.node },
  },
  {
    // CommonJS config (Lighthouse CI only reads CommonJS).
    files: ["**/*.cjs"],
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
]);
