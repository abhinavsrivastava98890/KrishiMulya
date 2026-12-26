# KrishiMulya

Mobile-first mandi price discovery and net-profit calculator for farmers, traders/FPOs, and admins. Compares official Agmarknet rates with verified community reports and buying offers after factoring in transport and mandi fees.

The interface adapts across phone, tablet, and desktop layouts, with bottom navigation on smaller screens and role-based side navigation on desktop.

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

Requires **Node.js 22+** and Git.

```bash
git clone <repo-url>
cd KrishiMulya
npm install
```

Start both the API server and frontend together:

```bash
npm run dev
```

The API runs at `http://localhost:5001` and the client at `http://localhost:5173`.
To run them in separate terminals instead:

```bash
# Terminal 1 - API server
npm run dev:server

# Terminal 2 - React client
npm run dev:client
```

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
