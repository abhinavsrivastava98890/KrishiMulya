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
- **Trader / FPO Panel**: Live buying-rate dashboard, offer management, farmer inquiries, receipt review/confirmation, crop demand, and local-rate verification. Farmers can inquire against active offers and upload purchase slips after acceptance; dashboard counts and transaction history come from the API/database, not frontend demo constants.
- **Admin Panel**: Responsive dashboard with moderation stats, pending verification queue with receipt preview, flagged suspicious reports with anomaly reasons, and official Agmarknet rate updates
- **Role-Based Auth**: Protected routes across all three panels with Phone Number + OTP login. Runs in local fallback mode with seeded data until `DATABASE_URL` is configured.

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

### Test Accounts (Phone OTP Login)
| Role | Mobile Number | Dev OTP |
|---|---|---|
| Farmer | `98390 44556` | `123456` |
| Trader / FPO | `98390 11220` | `123456` |
| Admin | `94150 99001` | `123456` |

Any new 10-digit mobile number automatically creates a Farmer account.

## Database & Storage Setup
1. Copy `server/.env.example` to `server/.env` and fill:
   - `DATABASE_URL` (transaction pooler / runtime PostgreSQL connection)
   - `DIRECT_URL` (session pooler / direct connection for setup)
   - `JWT_SECRET`
   - `CLOUDINARY_URL` *(optional — falls back to local `server/uploads/` if blank)*
2. Copy `client/.env.example` to `client/.env` (leave `VITE_API_BASE_URL` blank for local dev proxy).
3. Initialize schema and seed data:
   ```bash
   npm run db:setup --workspace=server
   ```
   Uses [server/src/db/schema.sql](server/src/db/schema.sql) and [server/src/db/seed.sql](server/src/db/seed.sql).
   For an existing PostgreSQL deployment, apply the updated schema before deploying new APIs; it adds the farmer profile address field and creates the trader inquiry/receipt and farmer price-alert tables.
4. Restart `npm run dev` — `/api/health` reports `"mode": "postgres"`, `dbConnected`, and `schemaReady`; it returns HTTP 503 if PostgreSQL is unreachable or a required schema table is missing.

## Production Build
```bash
npm run build
npm run start:server
```
