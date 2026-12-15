# Portfolio + Shop

Sumet's portfolio site: the work, an about page, a small shop selling the
systems as source-code packages, a visitor chat, and an admin area for orders,
products, chat and analytics.

Next.js 16 (App Router) · Prisma 5 · Postgres (Neon) · deployed on Vercel.

## Run it

```bash
cp .env.example .env.local   # fill in DATABASE_URL, ADMIN_JWT_SECRET, ADMIN_PASSWORD
npm ci
npx prisma migrate deploy && npm run db:seed   # seed only fills an empty catalogue
npm run dev                                     # http://localhost:3000, admin at /admin
```

## Checks

```bash
npm test            # node:test, database stubbed — never touches a real DB
npm run type-check
npm run lint
```

CI runs all three on master and on pull requests (`.github/workflows/ci.yml`).

## Where things live

| What | Where |
|---|---|
| Shop catalogue | the `Product` table, edited at `/admin/products`. `prisma/products.json` only seeds an empty table. |
| Product rules (fields, limits, image URLs) | `src/lib/products/schema.ts` — used by the form, the API and the seed |
| Admin auth | `src/lib/auth/`, guard for pages in `src/proxy.ts`, for APIs in `requireAdmin` |
| Owner notifications (chat, new orders) | `src/lib/chat/notify.ts` |
| Analytics queries | `src/lib/analytics.ts` (days are Bangkok days) |

## Deploying

`npm run build` runs `scripts/prepare-db.mjs` first: on a production build it
applies migrations and seeds an empty catalogue. Vercel Preview builds leave the
database alone unless `MIGRATE_ON_PREVIEW=1` (only for a Preview with its own
database).

Migrations are forward-only. After a migration that changes columns, do not
Instant-Rollback to a deployment from before it; fix forward, or restore from a
Neon point-in-time branch.
