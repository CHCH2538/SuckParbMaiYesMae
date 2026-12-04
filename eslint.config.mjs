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

// src/domain holds pure rules (money, trip themes, stickers): no UI framework, no IO.
const domainImports = {
  paths: [...serverOnlyImports.paths],
  patterns: [
    ...serverOnlyImports.patterns,
    { group: ["react", "react/*", "react-dom", "react-dom/*", "next", "next/*"], message: "src/domain is pure: no react or next." },
    { group: ["@/server", "@/server/*", "**/server/*", "server-only"], message: "src/domain is pure: no server code." },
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
  {
    files: ["src/domain/**/*.ts"],
    rules: { "no-restricted-imports": ["error", domainImports] },
  },
  globalIgnores([".next/**", "out/**", "build/**", "coverage/**", "next-env.d.ts", ".agents/**", ".claude/**", "docs/**"]),
]);
