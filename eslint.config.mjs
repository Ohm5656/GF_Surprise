import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  // The supplied transparent SVGs need their exact viewBox dimensions.
  { rules: { "@next/next/no-img-element": "off" } },
  globalIgnores([".next/**", "test-results/**", "playwright-report/**", "next-env.d.ts"]),
]);
