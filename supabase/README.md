# Supabase Setup

KrishiMulya works out-of-the-box in **Local Demo Fallback Mode** before Supabase is configured.
When you are ready to switch to live Supabase Auth + PostgreSQL + Storage:

1. **Create a Supabase Project** at https://supabase.com/dashboard.
2. **Run Schema SQL:** Open **SQL Editor → New Query**, paste `supabase/schema.sql`, and click **Run**.
3. **Run Seed SQL:** Open a new query, paste `supabase/seed.sql`, and click **Run**.
4. **Create Users:** Go to **Authentication → Users** (or use the app's Sign Up form for Farmer & Trader/FPO accounts).
5. **Promote an Admin:** Since self-signup blocks the `admin` role for security, promote your admin account in SQL Editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'admin@yourdomain.com';
   ```
6. **Copy Credentials:** From **Project Settings → API**:
   - Copy `server/.env.example` to `server/.env` and fill `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
   - Copy `client/.env.example` to `client/.env` and fill `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
7. **Restart Server & Client:** `/api/health` will automatically switch from `mode: "demo"` to `mode: "supabase"`.
