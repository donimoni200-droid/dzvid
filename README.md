# DzVid

**منصة جزائرية للإعلان بفيديوهات UGC** — an Algerian performance-UGC platform (jointrybe-style): brands launch **creator programs** where creators earn commission per confirmed sale with their own promo code, and fixed-fee **protected video orders** (briefs → applications → escrow). Everything in DZD with Edahabia/CIB payments via **Chargily Pay** and manual CCP/BaridiMob payouts.

- Languages: **العربية (default, RTL)** · Français · English
- Stack: Next.js 15 (App Router, Server Components + Server Actions) · TypeScript strict · PostgreSQL 16 + Prisma · Tailwind CSS + shadcn/ui · next-intl · Auth.js v5 · TanStack Query · recharts

## The two collaboration models

| | Creator programs (performance) | Video orders (fixed fee) |
| --- | --- | --- |
| How it works | Creators join in one tap, get a **unique promo code**, submit videos; the brand **confirms sales** made with each code and commission lands in the creator's wallet | Brand posts a brief (or hires directly) → creators apply → brand accepts and pays → money is held in **escrow** until the video is approved |
| Money | Brand tops up program funds via Chargily; commission is paid from the escrowed balance on each confirmed sale | `subtotal = price × count`, brand pays `+5%` fee, creator earns `−15%` commission (rates snapshotted per order) |
| Safety | Funds only leave escrow as confirmed commissions | Auto-approval after 5 days, revisions, dispute system |

## Quick start (local development)

Prerequisites: Node.js 20+, a PostgreSQL 16+ database (Docker command below).

```bash
# 1. Start a local PostgreSQL 16 via Docker (or point DATABASE_URL at your own)
docker compose up -d db

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env        # then edit values (at least AUTH_SECRET + ADMIN_PASSWORD)

# 4. Create the database schema and seed it
#    (58 wilayas, platform settings, admin account, demo programs/orders
#     with a fully consistent ledger when SEED_DEMO=true)
npm run db:deploy           # prisma migrate deploy
npm run db:seed

# 5. Run
npm run dev                 # http://localhost:3000 → /ar
```

Useful scripts:

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on `0.0.0.0:3000` |
| `npm run build` / `npm start` | Production build / serve (standalone output) |
| `npm run typecheck` | TypeScript strict check |
| `npm test` | Vitest unit tests (money, ledger, state machine, commissions, webhook signature) |
| `npm run e2e` | Playwright end-to-end tests (needs a running app + seeded DB) |
| `npm run worker` | Video worker: watermarked 480p previews + thumbnails (ffmpeg) |
| `npm run db:migrate` | Create/apply dev migrations |
| `npm run db:deploy` | Apply migrations (CI/production) |
| `npm run db:seed` | Seed settings + wilayas + admin (+ demo data if `SEED_DEMO=true`) |
| `npm run db:studio` | Prisma Studio |
| `node scripts/i18n-check.js` | Verify ar/fr/en key parity + duplicate keys |

### Demo accounts (only when `SEED_DEMO=true`)

| Role | Email | Password |
| --- | --- | --- |
| Admin | value of `ADMIN_EMAIL` (default `admin@dzvid.dz`) | value of `ADMIN_PASSWORD` |
| Creator / Brand accounts | `amina@demo.dz`, `youcef@demo.dz`, `lila@demo.dz`, `riad@demo.dz`, `sara@demo.dz`, `brand@dztech.dz`, `brand@yasminebeauty.dz`, `brand@cuisinedz.dz` | `Demo#2025` |

The demo data includes 2 open creator programs with funded balances, 5 members with promo codes, 10 ledger-consistent confirmed sales, sample requests, and orders across every lifecycle state — log in as `brand@yasminebeauty.dz` to see the program management screens.

## Environment variables

See [.env.example](./.env.example) — every variable is documented inline. Key ones:

- `DATABASE_URL` — PostgreSQL connection string
- `AUTH_SECRET` — Auth.js session secret (`openssl rand -base64 32`)
- `CHARGILY_MODE` — `test` or `live` (Chargily Pay V2)
- `R2_*` — Cloudflare R2 private bucket for videos. **Leave empty to fall back to local disk storage** (`.storage/`, served through the authenticated `/api/files` route) — perfect for development.
- `RESEND_API_KEY` — leave empty to log emails to the console
- `SEED_DEMO` — set to `true` for realistic demo data

## Money & data integrity rules

- Amounts are **integers in DZD** — never floats (`src/server/money.ts`).
- Every money movement writes **balanced double-entry ledger rows** inside one Prisma transaction (`src/server/ledger.ts` + `src/server/programs/commission.ts`); the admin ledger viewer raises a red banner if entries ever stop summing to 0.
- Commission percentages are **snapshotted on each Order/Program** at creation time, so later PlatformSetting changes never affect existing records.
- The Chargily webhook is the ONLY place where a payment becomes real: raw-body HMAC-SHA256 signature verification (timing-safe), idempotent processing, single transaction with the ledger.
- Program funds are escrowed: a sale can only be confirmed while the program balance covers the commission.

## Architecture map

```
src/
  app/[locale]/           # ar (RTL default) / fr / en
    (public)/             # landing, programs browse, creators directory, leaderboard, how-it-works, terms, privacy
    (auth)/               # login, register, verify-email, forgot/reset password
    creator/              # dashboard, briefs browse/apply, orders, programs (promo code, submit, sales, samples), wallet, portfolio, settings
    brand/                # dashboard, briefs, programs (top-up, confirm sales, review videos, samples), orders, creators, settings
    admin/                # overview (charts), users & verification, orders, briefs, programs, payouts, disputes, ledger (+CSV), settings, audit log
    messages/             # chat threads (5s polling, TanStack Query)
    notifications/
    payments/[orderId]/   # Chargily success (status polling) & failure pages
  app/api/                # auth, chargily webhook, uploads (local mode), files, cron, chat, notifications, payments status, ledger.csv
  server/                 # db, auth, money, ledger, chargily, storage (R2 + local), emails, notifications, permissions, rate-limit, orders (state machine + service + cron), programs (commission), actions/*
  lib/                    # zod schemas, constants, formatting, form errors
  messages/               # ar / fr / en — 987 keys each, parity-checked
worker/                   # Node worker: ffmpeg 480p watermarked preview + 1s thumbnail
scripts/i18n-check.js     # locale parity gate
e2e/                      # Playwright specs (auth flow, brief → order, program join)
```

## Video pipeline

Creators upload **directly from the browser** to R2 with presigned PUT URLs (≤ 500 MB, MP4/MOV). The worker polls for `UPLOADED` videos, generates a **480p watermarked "DzVid PREVIEW"** and a **1-second thumbnail**, then marks them `READY`. The original file is only exposed to the order parties after the order completes.

## Production deployment (single VPS)

```bash
# 1. Point your domain's DNS at the VPS, then:
cp .env.example .env    # fill AUTH_SECRET, CRON_SECRET, CHARGILY_*, R2_*, APP_URL, ADMIN_*

# 2. Set your domain in the Caddyfile (replaces dzvid.dz)

# 3. Build and run the whole stack
docker compose --profile production up -d --build
#    → app + worker + cron + PostgreSQL + Caddy (automatic HTTPS)
```

- Migrations and the seed run automatically on container start (`prisma migrate deploy` + seed).
- The `cron` service calls `/api/cron/tick` every 15 minutes (auto-approve delivered orders after 5 days, expire unpaid checkouts after 24h). You can also call it manually: `curl -H "x-cron-secret: $CRON_SECRET" https://your-domain/api/cron/tick`.
- **Chargily test → live**: set `CHARGILY_MODE=live` and add your live keys in `.env`, then restart. Test mode uses `pay.chargily.net/test/api/v2`.
- Backups: `docker compose exec db pg_dump -U dzvid dzvid > backup.sql` (also back up the Caddy volume for certificates and R2 for media).

## Testing

```bash
npm test        # Vitest: money math, ledger balance invariants, state machine,
                # program commissions, promo codes, Chargily signature verification
npm run e2e     # Playwright: register+verify+login, brief→application→order,
                # join program + promo code + leaderboard
```
