# KrishiMulya

**Indian Mandi Prices, Made Simple.** — A decentralised, bilingual (`EN | हिं`), mobile-first APMC mandi price discovery, net-profit comparison, and real-time arbitrage platform built for Indian farmers, traders/FPOs, and community validators.

Instead of relying on a single editable rate sheet, KrishiMulya blends **official `data.gov.in` Agmarknet rates**, **receipt-backed community reports verified by weighted consensus**, and **active Trader/FPO buying offers** — then deducts realistic **transport, mandi fees, handling, labour, and spoilage** to reveal actual take-home earnings.

- **Live Frontend (Vercel PWA):** https://krishimulya.vercel.app
- **Live Backend API (Render):** https://krishimulya.onrender.com/api/health
- **Responsive Design:** Adapts cleanly from `320px` mobile (5-tab floating `BottomNav`) to `1920px` desktop (unified role-aware top pill navigation).

---

## Core Highlights

### 1. 4-Role Decentralised Consensus Architecture

| Role / Panel | Who Uses It | Key Capabilities |
|---|---|---|
| **Farmer (Kisan)** | Farmers | Live nearest mandi & crop watchlist, `/farmer/compare` (official vs verified rates, 7D–180D trends, interactive Leaflet map, CSV export, buyer demand), `/farmer/calculator` (transport/fee overrides), `/farmer/report` (registered trader selector, GPS check, receipt proof upload, SHA-256 duplicate slip detection), `/farmer/inquiries` (offer inquiries & receipt submission), and `/profile` (price alerts CRUD, live trust stats & earned badges). |
| **Trader / FPO** | Mandi buyers & FPOs | `/trader` overview dashboard, `/trader/rates` bulk offer editor (create, edit, pause/resume, delete buying rates), `/trader/new` offer form, crop demand posting, farmer inquiry & purchase-receipt review, and `/profile` business/license/payout settings (APMC license, GSTIN, weighbridge, cash/UPI/RTGS toggles). |
| **Community Verifier** | Trusted farmers/traders (`trust_score >= 80`) or appointed `verifier` accounts | Weighted voting (`weight 2.0`) on pending and flagged outlier reports in `/verifier`, anomaly score inspection, receipt preview, live quorum progress meters, and `/verifier/history` voting accuracy log. Traders with `trust_score 65–79` can vote (`weight 1.0`) on non-flagged pending rates only. |
| **System Admin** | Governance team *(minimal control)* | **Strictly locked out** of editing official prices and approving/rejecting reports (`HTTP 403 DECENTRALISED_POLICY_LOCK`). Manages Agmarknet sync monitoring (`/admin/sync`), mandi/crop catalog (`/admin/catalog`), spam account blocking & role assignment (`/admin/users`), and read-only audit logs & trader complaints (`/admin/audit`). |

**Consensus Quorum Rules (`server/src/services/consensusEngine.js`):**
- Resolution requires `|netMargin| >= 4.0` **and** `>= 2` distinct voters on the winning side.
- Flagged outlier reports (`anomaly_score >= 50`) additionally require **`>= 1` trusted validator (`weight >= 2.0`)** on the winning side.
- Self-voting is forbidden and resolved reports are locked.
- First-time resolution updates trust scores (clamped `10–100`): reporter `+5` (verified) / `-8` (rejected); voters `+2` (aligned) / `-2` (misaligned); verified reports award `+25` trust points with receipt proof (`+10` without).

---

### 2. Live APMC Price Arbitrage Dashboard (`/arbitrage`)
Publicly accessible (no login required, and also integrated into every authenticated navbar) across **Uttar Pradesh, Punjab, Maharashtra, and Madhya Pradesh**:
- Scans live `data.gov.in` Agmarknet records (`mode=live`) or the verified cluster snapshot (`mode=cluster`) with a **15-minute single-flight cache** and **60s manual refresh cooldown** (`429`).
- Models **discrete `100q` truck-capacity scaling**, **exact `breakEvenQtyQ`**, buy/sell mandi fees, handling, and optional spoilage.
- Interactive **Spread vs Cost** chart, **District × Commodity Heatmap**, filter/sort controls, and a slide-in **Route Breakdown Drawer** with cost waterfall, official intraday range, and profit-scaling curve.
- Keeps milled `Rice` separate from unmilled `Paddy` and filters non-crop outliers like `Wood`/`Firewood` (while preserving `Cauliflower`).

---

### 3. Grounded Voice AI Assistant (`KrishiMulya Sahayak`)
Mounted globally across authenticated screens via a floating mic button (`VoiceAssistantFab`):
- **App-only & grounded:** Answers strictly from live PostgreSQL market data, trader offers, price alerts, inquiries, verifier queue counts, and arbitrage spreads via **9 allowlisted role-aware tools** (`server/src/services/assistantTools.js`).
- **Dual routing engine:** Uses **Gemini 2.5 Flash REST function-calling** when `GEMINI_API_KEY` is set, and seamlessly falls back to a deterministic **Hindi / Hinglish / English intent router** (`server/src/services/assistantEngine.js`) when no key is configured.
- **Guardrails & rate limiting:** Out-of-scope chat (e.g. sports, jokes, general Q&A) is politely declined with `out_of_scope`; protected by auth and a `20 req/min` per-user limiter.
- **Voice I/O:** Uses browser Web Speech API (STT/TTS) with explicit error feedback (`network`, `audio-capture`, `language-not-supported`, `not-allowed`, `no-speech`), quick-tap prompt chips, and text input fallback.

---

### 4. UX, Accessibility & PWA
- **Full Bilingual Support (`EN | हिं`):** Persisted in `localStorage` and synced to `<html lang>` (`LanguageContext`).
- **Installable PWA:** Includes `client/public/manifest.webmanifest`, `client/public/sw.js`, transparent favicon/app icons, and SPA routing via `client/vercel.json`.
- **Calm GPU-Composited Motion System:** Route enter transitions, staggered cards, pulsing `LIVE` dots, breathing Voice FAB halo, listening equalizer bars, smooth drawer/sheet animations, animated trust/quorum meters, `ScrollToTop`, and `@media (prefers-reduced-motion: reduce)` support.
- **Accessibility & Resilience:** React `ErrorBoundary`, `aria-label` coverage across toggles/steppers, and zero horizontal clipping from `320px` to `1920px`.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend (`client/`)** | React 18, Vite 6, React Router v7, Tailwind CSS 3, Recharts, Leaflet / React-Leaflet |
| **Backend (`server/`)** | Node.js 22+, Express 4, Multer (memory upload), `pg` (PostgreSQL pool) |
| **Database & Storage** | Supabase PostgreSQL (**17/17 tables with RLS enabled**), Cloudinary *(with local `server/uploads/` fallback)* |
| **External APIs** | `data.gov.in` Agmarknet resource (`9ef84268-d588-465a-a308-a864a43d0070`), Google Gemini 2.5 Flash *(optional)* |
| **Hosting** | Vercel (Frontend SPA) + Render (Node API) + UptimeRobot (`/api/health` keep-alive) |

---

## Project Structure

```text
KrishiMulya/
├── client/
│   ├── public/                # PWA manifest, sw.js, icons, minimal local fallback assets
│   ├── vercel.json            # SPA rewrite rules
│   └── src/
│       ├── api/client.js      # Fetch wrapper with Bearer token handling
│       ├── components/        # arbitrage/, assistant/, features/, layout/, ui/ (incl. ErrorBoundary)
│       ├── context/           # AuthContext, LanguageContext
│       ├── pages/
│       │   ├── farmer/        # Home, Compare Mandis + Chart/Map, Calculator, Report, Inquiries, Mandi Traders
│       │   ├── trader/        # Dashboard, Overview, Rates Panel, New Offer Form
│       │   ├── verifier/      # Verification Queue, Voting History
│       │   ├── admin/         # Overview, Sync Monitor, Catalog, Users, Audit Logs
│       │   └── shared/        # AuthPage, ArbitrageDashboardPage, ProfilePage
│       └── utils/             # format.js, i18n.js (EN/HI translations)
└── server/
    └── src/
        ├── config/            # env.js, db.js
        ├── data/              # demoStore.js (local fallback), upDistrictCoords.js
        ├── db/                # schema.sql (17 RLS tables), seed.sql, setup.js
        ├── middleware/        # auth.js, errorHandler.js
        ├── routes/            # admin, arbitrage, assistant, auth, catalog, demands,
        │                      # inquiries, notifications, offers, prices, reports, traders, verifier
        └── services/          # agmarknetSync, anomalyDetector, arbitrageEngine, assistantEngine,
                               # assistantTools, consensusEngine, recommendationEngine,
                               # repository, storageService, trustEngine, validation
```

---

## Database Schema (17 Tables — All RLS Enabled)

`profiles`, `otp_codes`, `mandis`, `crops`, `official_prices`, `price_reports`, `report_votes`, `trader_offers`, `crop_demands`, `trader_inquiries`, `trader_receipts`, `trader_reviews`, `trader_reports`, `price_alerts`, `notifications`, `sync_logs`, `audit_logs`.

- Falls back cleanly to in-memory seeded demo data when `DATABASE_URL` is blank.
- `/api/health` verifies live database connectivity and schema readiness (`HTTP 503` if PostgreSQL is unreachable or missing tables).

---

## Security & Hardening
- **Role-locked OTP signup:** New phone logins always create a `farmer` account (`trust_score: 60`); privileged roles (`trader`, `verifier`, `admin`) cannot be self-assigned.
- **Admin lockouts:** `POST /api/admin/official-prices` and `PATCH /api/admin/reports/:id/review` explicitly return `403 DECENTRALISED_POLICY_LOCK`.
- **Upload safety:** MIME allowlist + magic-byte validation (`JPG`, `PNG`, `WebP`, `PDF`), safe folder-name guards, and SHA-256 duplicate slip hashing.
- **URL & input validation:** `isSafeUrl()` blocks `javascript:`/`data:`/traversal URLs on avatar and crop icon fields; matching upper-bound validation on both `POST` and `PATCH` routes for offers, demands, mandis, and crops.
- **HTTP headers & proxy safety:** `x-powered-by` disabled, `trust proxy: 1`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and bounded rate-limit `Map` pruning.
- **Dependency health:** `npm audit --omit=dev` → `0` vulnerabilities.

---

## Key API Endpoints

| Group | Endpoints |
|---|---|
| **Public** | `GET /api/health`, `GET /api/stats`, `GET /api/auth/mode`, `POST /api/auth/otp/send`, `POST /api/auth/otp/verify`, `GET /api/arbitrage/opportunities`, `GET /api/arbitrage/heatmap`, `GET /api/arbitrage/pair-detail` |
| **Auth & Profile** | `GET /api/me`, `PATCH /api/me` *(JSON or multipart `avatar`)*, `PATCH /api/me/password`, `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all` |
| **Market & Prices** | `GET /api/crops`, `GET /api/mandis`, `GET /api/prices/watchlist`, `GET /api/prices/compare`, `GET /api/prices/trends` *(7–180 days)*, `POST /api/calculator/net-profit`, `GET/POST/PATCH/DELETE /api/prices/alerts` |
| **Reports & Verifier** | `GET /api/reports/mine`, `POST /api/reports`, `POST /api/reports/:id/vote`, `GET /api/verifier/queue`, `GET /api/verifier/history` |
| **Traders, Offers & Inquiries** | `GET/POST/PATCH/DELETE /api/offers`, `GET/POST/PATCH/DELETE /api/demands`, `GET /api/mandis/:mandiId/traders`, `GET /api/traders/:traderId/profile`, `POST /api/traders/:traderId/report`, `GET /api/inquiries/mine`, `POST /api/offers/:offerId/inquiries`, `POST /api/inquiries/:id/receipt`, `GET/PATCH /api/trader/inquiries`, `GET/PATCH /api/trader/receipts` |
| **Voice AI & Arbitrage Refresh** | `GET /api/assistant/status`, `POST /api/assistant/query`, `POST /api/arbitrage/refresh` *(trader/verifier/admin, 60s cooldown)* |
| **Admin (Governance Only)** | `GET /api/admin/overview`, `GET /api/admin/sync/logs`, `POST /api/admin/sync/agmarknet`, `GET /api/admin/official-prices` *(read-only)*, `GET /api/admin/catalog`, `POST/PATCH /api/admin/mandis`, `POST/PATCH /api/admin/crops`, `GET /api/admin/users`, `PATCH /api/admin/users/:id/block`, `PATCH /api/admin/users/:id/unblock`, `PATCH /api/admin/users/:id/role`, `PATCH /api/admin/offers/:id/hide`, `GET /api/admin/audit-logs`, `GET /api/admin/trader-reports` |

---

## Local Setup

Requires **Node.js 22+** and Git.

```bash
git clone https://github.com/abhinavsrivastava98890/KrishiMulya.git
cd KrishiMulya
npm install
```

Configure environment files (copy from examples):
- `server/.env.example` → `server/.env`
- `client/.env.example` → `client/.env` *(leave `VITE_API_BASE_URL` blank for local Vite proxy)*

Initialize database schema & baseline seed data (if `DATABASE_URL` / `DIRECT_URL` are set):

```bash
npm run db:setup --workspace=server
```

Start both API (`http://localhost:5001`) and frontend (`http://localhost:5173`):

```bash
npm run dev
```

Or run them separately:

```bash
npm run dev:server
npm run dev:client
```

### Demo / Evaluation Accounts (Phone OTP Login)

| Role | Mobile Number | Dev OTP |
|---|---|---|
| **Farmer** | `98390 44556` | `123456` |
| **Trader / FPO** | `98390 11220` | `123456` |
| **Community Verifier** | `98390 77889` | `123456` |
| **System Admin** | `94150 99001` | `123456` |

Any new 10-digit Indian mobile number automatically creates a `farmer` account.

---

## Environment Variables (`server/.env`)

| Variable | Required | Purpose |
|---|---|---|
| `PORT` | No | API port (default `5001`) |
| `CLIENT_ORIGIN` | Yes (prod) | Allowed CORS origin(s), comma-separated (e.g. `https://krishimulya.vercel.app`) |
| `JWT_SECRET` | Yes (prod) | Strong signing secret for session tokens (server refuses default secret in production) |
| `DATABASE_URL` | No* | PostgreSQL transaction pooler URL *(blank = local demo fallback)* |
| `DIRECT_URL` | No* | PostgreSQL direct/session URL for `db:setup` |
| `CLOUDINARY_URL` | No | Cloud receipt/avatar/icon storage *(blank = local `server/uploads/`)* |
| `CLOUDINARY_FOLDER` | No | Upload folder (default `krishimulya/receipts`) |
| `DATA_GOV_API_KEY` | No | Live `data.gov.in` Agmarknet API key *(blank = sync cleanly skipped)* |
| `AGMARKNET_RESOURCE_ID` | No | Default `9ef84268-d588-465a-a308-a864a43d0070` |
| `AGMARKNET_STATE` | No | Default `Uttar Pradesh` |
| `GEMINI_API_KEY` | No | Enables Gemini 2.5 Flash function-calling for Voice AI *(blank = local HI/Hinglish/EN router)* |
| `GEMINI_MODEL` | No | Default `gemini-2.5-flash` |
| `ALLOW_EMAIL_AUTH` | No | Legacy email/password login toggle (`false` in production) |
| `SHOW_DEMO_ACCOUNTS` | No | Shows demo autofill cards & OTP hint (`false` by default in production) |

## Production Build

```bash
npm run build
npm run start:server
```

---

## Known Limitations & Phase-2 Roadmap
- **Dev OTP testing mode:** Real SMS gateway (MSG91 / Twilio) and failed-OTP attempt caps are not yet wired; dev OTP `123456` is enabled for evaluation.
- **Progressive KYC Gate:** Profile fields for APMC license and GSTIN already exist in PostgreSQL; mandatory trader document-upload approval (`draft → pending_kyc → verified`) and optional DigiLocker/PM-KISAN farmer badges are planned for Phase 2.
- **Voice AI Speech Input:** Browser Web Speech STT works in Chrome, Edge, and Android; Brave blocks Google's speech endpoint (`network` error), so quick-tap chips and text input remain available as fallbacks.
- **LLM Upgrade:** Configure `GEMINI_API_KEY` on Render to upgrade Voice AI from the deterministic router to Gemini 2.5 Flash tool-calling.

---

## Team
- **Abhinav Srivastava** — Architecture, Decentralised Consensus, Arbitrage Engine, Voice AI, Security & Deployment
- **Shekhar Singh** — Farmer & Trader UI/UX, Profile Photo Upload, Mobile Responsiveness
- **Raja Yadav** — Price Alerts, Bilingual Localization (`EN | हिं`), GPS & Registered Trader Reporting

## License
MIT — see [LICENSE](LICENSE).
