# Irish Investment Research & Savings Dashboard — Architecture

Personal, single-user research and planning tool. It does **not** execute trades,
does **not** promise returns, and never presents speculative predictions as fact.

Status: **Phase 1 implemented** (this PR). Phases 2–4 are stubbed in the
navigation with a description of what they will do, so the information
architecture is final even though the data behind it isn't built yet.

---

## 1. System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│  Browser (Next.js App Router, React, TypeScript, Tailwind)      │
│  - Server Components for data fetching (no client-side API keys) │
│  - Client Components for interactive forms/charts (Recharts)     │
└───────────────────────────▲───────────────────────────────────────┘
                            │ HTTPS, same-origin
┌───────────────────────────┴───────────────────────────────────────┐
│  Next.js Server (Route Handlers / Server Actions)                │
│  - NextAuth.js session (httpOnly, secure, signed JWT/DB session) │
│  - Zod input validation on every route                           │
│  - Rate limiting middleware (per-IP + per-session token bucket)  │
│  - Audit log writer (append-only table)                          │
├─────────────────────────────────────────────────────────────────┤
│  Domain layer (src/server/*)                                     │
│  - goal engine (projection/scenario math)                        │
│  - portfolio engine (valuation, allocation, risk checks)         │
│  - provider registry (interface-driven, see §3)                  │
├─────────────────────────────────────────────────────────────────┤
│  Data access (Prisma ORM)                                        │
├─────────────────────────────────────────────────────────────────┤
│  PostgreSQL (Supabase-compatible)  │  Encrypted secrets (env/KMS) │
└─────────────────────────────────────────────────────────────────┘
                            │
              (Phase 2+) scheduled jobs (Vercel Cron / worker)
                            │
        ┌───────────────────┴───────────────────┐
        │   External data providers (§4)         │
        │   quotes · fundamentals · 13F · news    │
        └─────────────────────────────────────────┘
```

Key decisions:

- **All external API keys live server-side only** (`process.env`, never
  `NEXT_PUBLIC_*`). The browser never talks to a third-party financial API
  directly — every call goes through a Next.js Route Handler that attaches
  credentials server-side.
- **Provider abstraction**: every external data type (quotes, fundamentals,
  13F filings, news) is accessed through a TypeScript interface
  (`src/server/providers/*`). Phase 1 ships a `MockProvider`. Swapping to a
  real vendor later means implementing the interface, not rewriting pages.
- **Single-user app**: this is a personal tool, not a multi-tenant SaaS.
  Auth still uses full NextAuth session handling, hashed credentials, CSRF
  protection and rate limiting, because personal financial data deserves
  that regardless of user count.
- **Every stored financial data point carries provenance**: value, currency,
  reporting period, publication date, source, `isEstimate` flag, and
  `lastUpdatedAt` (see `DataPoint`-style columns in §2). This is what lets
  the app show "sources disagree" instead of silently picking one, and flag
  stale data.

---

## 2. Database Schema (PostgreSQL via Prisma)

Full schema lives in `prisma/schema.prisma`. Summary of the Phase 1 tables:

| Table | Purpose |
|---|---|
| `User` | Single personal user, hashed password, auth metadata |
| `GoalSettings` | The one active savings/investment goal + assumptions |
| `GoalOneOffDeposit` | Additional lump-sum deposits toward the goal |
| `Holding` | A portfolio position (ticker, shares, cost basis, broker, thesis…) |
| `Transaction` | Buy/sell/dividend/fee events backing realised P&L and tax records |
| `CashAccount` | Cash balances counted toward the goal |
| `Watchlist` / `WatchlistItem` | Multiple named watchlists, one row per followed company |
| `JournalEntry` | Investment journal decision log |
| `RiskSettings` | Goal-protection limits (Page 9) |
| `TaxRule` | Versioned, admin-editable tax rates with effective date + source |
| `Alert` | User-configured alert rules (Phase 3 delivery, schema ready now) |
| `AuditLog` | Append-only record of sensitive actions |
| `DataPoint` (pattern) | Reusable shape for provenance: `value, unit, currency, period, publishedAt, source, isEstimate, fetchedAt` — used by Phase 2+ fundamentals/quote caching tables (`QuoteCache`, `FundamentalFact`) |

Design notes:

- Money is stored as `Decimal` (Prisma `Decimal`, Postgres `numeric`), never
  `float`, to avoid rounding drift in balances and tax figures.
- `Holding.currency` and an FX table let the portfolio value roll up to EUR
  without discarding the original currency (needed for Page 10 currency
  tracking).
- `TaxRule` has `effectiveFrom`, `effectiveTo`, `source`, so no rate is ever
  hard-coded without a citation, per the requirement.
- `JournalEntry` has a `NOT NULL` constraint pairing: a `convictionLevel =
  'STRONG'` watchlist item requires a linked `JournalEntry` with non-empty
  `thesis` and `risks` — enforced in the application layer (Prisma can't
  express cross-table conditional constraints) and re-checked in the API
  route.

---

## 3. Data Providers — Recommendations, Cost, Limitations

The provider layer is interface-driven so any of these can be swapped in
later without touching UI code. Recommended path, roughly in the order
you'd actually wire them up:

| Data need | Recommended provider | Tier | Notes |
|---|---|---|---|
| Delayed quotes, basic fundamentals | **Financial Modeling Prep (FMP)** or **Twelve Data** | Free tier (250–800 req/day) → paid ($15–50/mo) | Good breadth for a personal project; check licence terms before public redistribution (fine for a private single-user dashboard) |
| Deep fundamentals / long financial history | **Financial Modeling Prep** (statements, ratios) | Paid ($20–50/mo) | 5–10yr statements needed for Page 4 |
| US company filings (10-K/10-Q, ownership) | **SEC EDGAR full-text & XBRL APIs** | Free | Official, no key required, but rate-limited (10 req/s, must set a descriptive `User-Agent`) — the only source used for 13F/insider data, per the requirement to use "legitimate public filings" |
| 13F institutional holdings | **SEC EDGAR 13F full-text search + XBRL** directly, or **WhaleWisdom API** for convenience | Free (EDGAR) / paid (WhaleWisdom, ~$50+/mo) | EDGAR is authoritative; WhaleWisdom is a paid convenience wrapper — prefer EDGAR as source of truth, cite it always |
| Insider transactions (Form 4) | **SEC EDGAR** | Free | Same rate-limit rules |
| EU/Irish company filings | **Companies Registration Office (CRO) Ireland**, **ESMA/national regulator filings**, company IR pages | Free (mostly) | No single EU-wide free API equivalent to EDGAR; expect manual/IR-page sourcing for EU names |
| Benchmarks (S&P 500, MSCI World, Nasdaq-100, STOXX 600) | Index provider via the quotes API (ETF proxies: e.g. CSPX, SWDA, EQQQ, MEUD) or **Stooq** (free, delayed, EOD) | Free–low cost | Track a liquid UCITS ETF as an EUR-friendly proxy for each index |
| News | **NewsAPI**, **Finnhub news endpoint**, or official RSS from company IR / exchange (Euronext, LSE, Nasdaq) | Free tier limited (Finnhub, NewsAPI) | Prioritise official RSS + primary filings per the requirement; treat NewsAPI/Finnhub as secondary aggregation only |
| FX rates (EUR conversion) | **European Central Bank (ECB) daily reference rates** | Free, official | Authoritative EUR FX source, daily |

**Costs**: a workable Phase 2–3 setup (FMP paid tier + EDGAR + ECB + Stooq)
runs roughly €30–70/month. Phase 1 needs **€0** — everything is mocked.

**Legal / storage notes**:

- SEC EDGAR and ECB data are public-domain / government data — safe to
  store and display, with attribution.
- Commercial API data (FMP, Twelve Data, WhaleWisdom, NewsAPI) is licensed
  for *your* use under their terms — generally fine to cache for a private,
  single-user dashboard, but **not** for redistributing to other users or
  publishing scraped content publicly. Since this app is private/personal,
  that's compatible; revisit licensing before ever multi-tenanting it.
- Never store brokerage login credentials. If a brokerage integration is
  added later, use a read-only aggregation API (e.g. an Open Banking/PSD2
  provider) that issues scoped tokens — never store the broker password
  itself (see §8 Security).

---

## 4. Legal Data Boundaries

- ✅ Store/display: SEC EDGAR filings and derived facts, ECB FX rates,
  company IR announcements, your own portfolio/journal data, licensed
  vendor data within its terms.
- ✅ Cache commercial vendor data server-side for your own dashboard use,
  respecting the vendor's cache-duration/redistribution terms (store the
  vendor's terms URL alongside the API key in config for future reference).
- ❌ Do not scrape paywalled news sites or redistribute their full article
  text — store headline, publisher, date, link, and a short fair-use
  summary only (see Page 6 design).
- ❌ Do not store brokerage credentials, ever.
- ❌ Do not present AI-generated or estimated figures as "reported" —
  every fact needs an `isEstimate` flag and, for AI summaries, a citation.

---

## 5. Page-by-Page Implementation Plan

| # | Page | Phase | Status in this PR |
|---|---|---|---|
| 1 | Financial Goal Dashboard | 1 | ✅ Built |
| 2 | Portfolio Tracker | 1 | ✅ Built |
| 3 | Long-Term Stock Screener | 2 | 🔜 Stub with planned filter/scoring design |
| 4 | Company Research | 2 | 🔜 Stub |
| 5 | Institutional & Hedge-Fund Activity | 3 | 🔜 Stub |
| 6 | News & Source Intelligence | 2 | 🔜 Stub |
| 7 | Watchlist & Research Journal | 1 | ✅ Built |
| 8 | AI Research Assistant | 3 | 🔜 Stub |
| 9 | Risk & Goal Protection | 1 (lite) / 4 (full) | ✅ Basic risk limits + stress tests built; glide-path automation UI is Phase 4 |
| 10 | Tax & Currency Tracking | 4 | 🔜 Stub (schema exists, admin UI is Phase 4) |
| — | Home Summary | 1 | ✅ Built |
| — | Auth | 1 | ✅ Built |

---

## 6. Rate Limits & Caching (for Phase 2+ providers)

- SEC EDGAR: 10 requests/second max, descriptive `User-Agent` required —
  fetch on a scheduled job (nightly), cache to `FundamentalFact`/filings
  tables, never call from a page render.
- Commercial quote APIs: free tiers are typically 250–800 requests/day —
  batch tickers, cache quotes for at least 15 minutes (delayed data anyway),
  and only refresh watchlist/portfolio tickers, not the whole universe.
- News APIs: cache aggressively (hourly) and de-duplicate by normalised
  headline + date + company before display (Page 6 requirement).
- All scheduled fetching runs via a background job (Vercel Cron calling a
  protected Route Handler, or a worker process reading the same Prisma
  schema) — never triggered by a user page load, so a slow vendor never
  blocks the UI.

---

## 7. Excluded from v1 (Phase 1)

- Any live market data (mocked only).
- Automatic trade execution (excluded permanently, not just v1, per spec).
- Brokerage integration of any kind.
- SEC 13F/insider ingestion, news ingestion, AI assistant calls to an LLM
  provider, stock screener over real fundamentals, company research pages
  with real multi-year financials.
- Push/email alert delivery (schema exists; delivery is Phase 3).
- Admin tax-rate editing UI (schema + seed data exist; editing UI is Phase 4).
- Multi-user support / roles.

---

## 8. Security (Phase 1 scope)

- NextAuth credentials provider, bcrypt-hashed password, secure httpOnly
  session cookie, CSRF protection (NextAuth built-in).
- Zod validation on every Route Handler input.
- Basic in-memory/token-bucket rate limiting middleware on auth and
  mutating routes (swap for Redis-backed limiter before any multi-instance
  deployment).
- `AuditLog` table records auth events and sensitive mutations
  (holding/journal/goal changes) with actor, action, timestamp.
- Secrets only via environment variables, documented in `.env.example`,
  never committed, never sent to the client.
- No brokerage passwords stored, no automatic order execution — enforced
  by simply not building that surface.

---

## 9. Wireframes

Text wireframes for both breakpoints — see `docs/wireframes.md` for the
full set (Home, Goal Dashboard, Portfolio Tracker, Watchlist/Journal,
Risk & Stress Test) at desktop (sidebar) and mobile (bottom nav / drawer)
breakpoints.

---

## 10. API Keys — Not Needed Yet

Phase 1 runs entirely on mock data and a local/managed Postgres instance.
The only configuration needed now is `DATABASE_URL`, `NEXTAUTH_SECRET`,
and the seeded personal login (`APP_USER_EMAIL` / `APP_USER_PASSWORD_HASH`
— see `.env.example`). Real provider API keys (FMP, EDGAR user-agent
string, news API key, etc.) will only be requested when Phase 2 work
actually starts.
