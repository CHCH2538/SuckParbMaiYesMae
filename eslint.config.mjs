import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Import boundaries (docs/architecture.md). Each block lists what a folder may NOT import.

const appwrite = {
  // Type-only imports are erased at build time, so test fakes may name Appwrite types.
  paths: [{ name: "node-appwrite", allowTypeImports: true, message: "Only src/server/data and src/server/auth talk to Appwrite." }],
  patterns: [
    {
      // Alias and relative forms, so `../appwrite` cannot slip past.
      group: ["@/server/appwrite", "**/server/appwrite", "./appwrite", "../appwrite"],
      message: "Only src/server/data and src/server/auth use the Appwrite client.",
    },
  ],
};

const serverEnv = {
  group: ["@/server/env", "**/server/env"],
  message: "Only src/server reads server env.",
};

const domainBans = {
  paths: [
    { name: "react", message: "src/domain holds pure rules: no React." },
    { name: "node-appwrite", message: "src/domain holds pure rules: no IO." },
    { name: "server-only", message: "src/domain is shared by server and browser." },
  ],
  patterns: [
    { group: ["next", "next/*", "react/*", "react-dom", "react-dom/*"], message: "src/domain holds pure rules: no framework code." },
    { group: ["@/server", "@/server/*", "**/server/*", "@/app/*", "@/components/*"], message: "src/domain depends on nothing above it." },
  ],
};

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Everything outside src/server: no Appwrite, no server env.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/server/**"],
    rules: {
      "no-restricted-imports": ["error", { paths: appwrite.paths, patterns: [...appwrite.patterns, serverEnv] }],
    },
  },
  {
    // Inside src/server, only the data layer and auth reach Appwrite (appwrite.ts itself builds the clients).
    files: ["src/server/**/*.{ts,tsx}"],
    ignores: ["src/server/data/**", "src/server/auth/**", "src/server/appwrite.ts"],
    rules: { "no-restricted-imports": ["error", appwrite] },
  },
  {
    files: ["src/domain/**/*.{ts,tsx}"],
    rules: { "no-restricted-imports": ["error", domainBans] },
  },
  globalIgnores([".next/**", "out/**", "build/**", "coverage/**", "next-env.d.ts", ".agents/**", ".claude/**", "docs/**"]),
]);
