# Trip Puan (ทริปป่วน)

Shared money for Thai group trips. Next.js on Vercel, Appwrite (Singapore) for auth, data and files.
Terms follow [GLOSSARY.md](GLOSSARY.md); scope is in [docs/product/v1-scope.md](docs/product/v1-scope.md).

## Run locally

Needs Node 24.

```bash
npm ci
cp .env.example .env.local   # then paste the Appwrite server key into APPWRITE_API_KEY
npm run dev                  # http://localhost:3000, health check at /api/health
```

`npm run check` runs lint, typecheck and tests. CI runs the same plus `npm run build`.

## Where things go

| Path | What |
|---|---|
| `src/app/` | Routes, layouts, the page shell |
| `src/strings/` | Every piece of UI text (`th.ts`; English later with the same shape) |
| `src/server/data/` | The data layer: every data change is a `defineMutation` (validate, `authorize`, run), called through `runMutation`. Permission rules live only in `authorize`. |
| `src/server/appwrite.ts`, `env.ts` | Appwrite admin client and server secrets. Only `src/server` may import them (ESLint enforces it). |
| `src/components/`, `src/lib/` | UI components (shadcn/ui, `components.json`) and helpers |

## Dependencies

`.npmrc` installs only versions published at least 7 days ago, never runs install scripts, and saves exact versions.
