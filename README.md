# KrishiMulya

Mobile-first mandi price discovery and net-profit calculator for farmers, traders/FPOs, and admins. Compares official Agmarknet rates with verified community reports and buying offers after factoring in transport and mandi fees.

## Modules
- **Farmer Panel**
  - Home dashboard with search, crop filter chips, best net-return card, quick actions, and nearby mandi rates
  - Mandi comparison with official Agmarknet vs verified community rates, FPO/trader offers, trust scores, receipt-verified counts, and an interactive Leaflet map
  - Net profit calculator with editable transport/fee overrides, multi-mandi breakdown, and Recharts comparison chart
  - Community price report form with receipt upload, SHA-256 duplicate detection, geolocation fallback, and anomaly checks
  - English / Hindi (`EN | हिं`) toggle
- **Trader / FPO Panel**: Create, update price, pause/resume, and delete buying offers by crop, grade, and quantity range (shown directly on farmer comparison cards)
- **Admin Panel**: Responsive dashboard with moderation stats, pending verification queue with receipt preview, flagged suspicious reports with anomaly reasons, and official Agmarknet rate updates
- **Role-Based Auth**: Protected routes across all three panels. Runs in local fallback mode with seeded data until Supabase credentials are configured.

## Local Setup

Requires **Node.js 20+** (for `node --watch`) and Git.

```bash
git clone <repo-url>
cd naam-secret-hai-bhai
npm run install:all
```

Start the backend and frontend in separate terminals:

```bash
# Terminal 1 - API server (http://localhost:5000)
npm run dev:server

# Terminal 2 - React client (http://localhost:5173)
npm run dev:client
```

If you are on Node < 20, run `npm run start:server` instead of `npm run dev:server`.

### Demo Accounts (local fallback mode)
| Role | Email | Password |
|---|---|---|
| Farmer | `farmer@krishimulya.in` | `Farmer@123` |
| Trader / FPO | `trader@krishimulya.in` | `Trader@123` |
| Admin | `admin@krishimulya.in` | `Admin@123` |

New Farmer and Trader/FPO accounts can also be created from `/login`.

## Supabase Setup
See [supabase/README.md](supabase/README.md) to configure live Supabase Auth, PostgreSQL, and Storage using `supabase/schema.sql`, `supabase/seed.sql`, `server/.env.example`, and `client/.env.example`.

## Production Build
```bash
npm run build
npm run start:server
```
