# Personal Research Terminal — Irish Investment Dashboard (Phase 1)

Private, single-user research and savings-planning dashboard. See
[`ARCHITECTURE.md`](./ARCHITECTURE.md) for the full system design, database
schema, data-provider plan, and page-by-page roadmap, and
[`docs/wireframes.md`](./docs/wireframes.md) for layout sketches.

This is a research and planning tool. It does not promise returns, does not
execute trades, and treats every projection as an illustration, not a
prediction.

## Stack

Next.js (App Router) + TypeScript + Tailwind CSS v4 + Prisma + PostgreSQL +
NextAuth (credentials) + Recharts. Market data is a mocked provider in
Phase 1, behind a swappable interface (`src/server/providers`).

## Local setup

1. **Database** — either:
   - `docker compose up -d` (starts Postgres 16 on `localhost:5432`), or
   - point `DATABASE_URL` at any Postgres 16 instance you already have
     (a native `apt install postgresql` works too).
2. Copy `.env.example` to `.env` and fill in `DATABASE_URL`,
   `NEXTAUTH_SECRET` (`openssl rand -base64 32`), and your own
   `APP_USER_EMAIL` / `APP_USER_PASSWORD` (this becomes your login).
3. Install dependencies and set up the schema:
   ```bash
   npm install
   npm run db:migrate   # creates tables
   npm run db:seed      # creates your login + sample goal/portfolio/watchlist data
   ```
4. Run it:
   ```bash
   npm run dev
   ```
   Sign in at `http://localhost:3000/login` with the email/password from
   step 2.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` / `npm run start` | Production build/run |
| `npm run lint` | ESLint |
| `npm run db:migrate` | Apply Prisma migrations |
| `npm run db:seed` | Seed your personal account + sample data |
| `npm run db:studio` | Prisma Studio (browse the DB) |

## What's built vs. planned

Phase 1 (this codebase): auth, goal dashboard + scenario calculator,
portfolio tracker (manual entry + CSV import), watchlist + research journal,
a lite risk/goal-protection page with stress tests, and a home summary.

Phases 2–4 (Screener, Company Research, Institutional Activity, News, AI
Assistant, full Tax admin) are stubbed in the navigation with a description
of what they'll do and which data sources they'll use — see
`ARCHITECTURE.md` §5 and the pages themselves.
