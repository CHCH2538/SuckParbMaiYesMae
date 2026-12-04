import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Only the server data layer (src/server) may talk to Appwrite or read secrets.
const serverOnlyImports = {
  paths: [
    { name: "node-appwrite", message: "Use the data layer in src/server instead." },
  ],
  patterns: [
    {
      // Alias and relative forms, so `../server/env` cannot slip past.
      group: ["@/server/appwrite", "@/server/env", "**/server/appwrite", "**/server/env"],
      message: "Only src/server may use the Appwrite client or server env.",
    },
  ],
};

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/server/**"],
    rules: { "no-restricted-imports": ["error", serverOnlyImports] },
  },
  globalIgnores([".next/**", "out/**", "build/**", "coverage/**", "next-env.d.ts", ".agents/**", ".claude/**", "docs/**"]),
]);
