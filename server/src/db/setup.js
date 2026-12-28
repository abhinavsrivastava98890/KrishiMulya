import fs from 'fs/promises';
import path from 'path';
import pg from 'pg';
import { fileURLToPath } from 'url';
import { env } from '../config/env.js';
import { hashDemoPassword } from '../data/demoStore.js';

const { Client } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function runSetup() {
  const connectionString = env.directUrl || env.databaseUrl;
  if (!connectionString) {
    console.error('[KrishiMulya DB Setup] Missing DIRECT_URL / DATABASE_URL in server/.env');
    process.exit(1);
  }

  const isLocal = connectionString.includes('localhost') || connectionString.includes('127.0.0.1');
  const client = new Client({
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });

  await client.connect();
  console.log('[KrishiMulya DB Setup] Connected to PostgreSQL.');

  try {
    const schemaSql = await fs.readFile(path.join(__dirname, 'schema.sql'), 'utf8');
    await client.query(schemaSql);
    console.log('[KrishiMulya DB Setup] Schema applied.');

    const seedSql = await fs.readFile(path.join(__dirname, 'seed.sql'), 'utf8');
    await client.query(seedSql);
    console.log('[KrishiMulya DB Setup] Market data seeded (crops, mandis, prices, reports, offers).');

    // Seed initial accounts (Farmer, Trader/FPO, Admin) idempotently with normalized phone numbers
    const seededUsers = [
      {
        email: 'farmer@krishimulya.in',
        phone: '+919839044556',
        password_hash: hashDemoPassword('Farmer@123'),
        full_name: 'Ramesh Yadav',
        role: 'farmer',
        district: 'Kanpur Dehat, UP',
        lat: 26.407,
        lng: 80.0256,
        trust_score: 78,
        organization_name: null,
      },
      {
        email: 'trader@krishimulya.in',
        phone: '+919839011220',
        password_hash: hashDemoPassword('Trader@123'),
        full_name: 'Arvind Mishra',
        role: 'trader',
        district: 'Kanpur Nagar, UP',
        lat: 26.4499,
        lng: 80.3319,
        trust_score: 91,
        organization_name: 'Kanpur Kisan FPO',
        registered_business_name: 'Kanpur Kisan FPO',
        shop_owner_name: 'Arvind Mishra',
        shop_phone: '+919839011220',
        shop_address: 'Gate 2, Kanpur Mandi, Kanpur Nagar, UP',
        mandi_license_number: 'UP-LKD-APMC-2024-0414',
        mandi_license_expiry: '2028-03-31',
        mandi_license_verified: true,
        gstin: '09AAHCK1234A1Z5',
        gst_verified: true,
        weighbridge_name: 'Dharm Kanta #14',
        operating_hours: 'Mon-Sat: 06:00 AM - 07:00 PM',
        accepting_lots_after: '05:00 PM',
        moisture_testing_available: true,
        bank_account_name: 'Kanpur Kisan FPO',
        bank_account_number: 'XXXXXXXX9012',
        bank_ifsc: 'SBIN0001234',
        bank_name: 'State Bank of India',
        upi_id: 'kanpurkisan@upi',
        payment_immediate_cash: true,
        payment_upi: true,
        payment_rtgs_neft: true,
        sms_alerts: true,
        whatsapp_alerts: true,
        auto_accept_inquiries: false,
      },
      {
        email: 'verifier@krishimulya.in',
        phone: '+919839077889',
        password_hash: hashDemoPassword('Verifier@123'),
        full_name: 'Satyendra Tiwari',
        role: 'verifier',
        district: 'Kanpur Dehat, UP',
        lat: 26.4321,
        lng: 80.1812,
        trust_score: 92,
        organization_name: 'Trusted Kisan Validator',
      },
      {
        email: 'admin@krishimulya.in',
        phone: '+919415099001',
        password_hash: hashDemoPassword('Admin@123'),
        full_name: 'Kavita Verma',
        role: 'admin',
        district: 'Kanpur Division HQ',
        lat: 26.4499,
        lng: 80.3319,
        trust_score: 100,
        organization_name: 'KrishiMulya Governance Desk',
      },
    ];

    for (const u of seededUsers) {
      // Do not overwrite role/name/trust on rerun so admin promotions stay intact.
      await client.query(
        `insert into public.profiles
          (email, phone, password_hash, full_name, role, district, lat, lng, trust_score, organization_name)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         on conflict (phone) where phone is not null do nothing`,
        [
          u.email,
          u.phone,
          u.password_hash,
          u.full_name,
          u.role,
          u.district,
          u.lat,
          u.lng,
          u.trust_score,
          u.organization_name,
        ]
      );
    }

    // Link seeded farmer/trader/admin rows to sample reports/offers/notifications if unlinked
    const farmerRes = await client.query(`select id from public.profiles where phone = '+919839044556'`);
    const traderRes = await client.query(`select id from public.profiles where phone = '+919839011220'`);
    const verifierRes = await client.query(`select id from public.profiles where phone = '+919839077889'`);
    const adminRes = await client.query(`select id from public.profiles where phone = '+919415099001'`);
    const farmerId = farmerRes.rows[0]?.id;
    const traderId = traderRes.rows[0]?.id;
    const verifierId = verifierRes.rows[0]?.id;
    const adminId = adminRes.rows[0]?.id;

    if (traderId) {
      await client.query(
        `update public.profiles set
          registered_business_name = $2,
          shop_owner_name = $3,
          shop_phone = $4,
          shop_address = $5,
          mandi_license_number = $6,
          mandi_license_expiry = $7,
          mandi_license_verified = true,
          gstin = $8,
          gst_verified = true,
          weighbridge_name = $9,
          operating_hours = $10,
          accepting_lots_after = $11,
          moisture_testing_available = true,
          bank_account_name = $12,
          bank_account_number = $13,
          bank_ifsc = $14,
          bank_name = $15,
          upi_id = $16,
          payment_immediate_cash = true,
          payment_upi = true,
          payment_rtgs_neft = true,
          sms_alerts = true,
          whatsapp_alerts = true,
          auto_accept_inquiries = false
         where id = $1`,
        [
          traderId,
          'Kanpur Kisan FPO',
          'Arvind Mishra',
          '+919839011220',
          'Gate 2, Kanpur Mandi, Kanpur Nagar, UP',
          'UP-LKD-APMC-2024-0414',
          '2028-03-31',
          '09AAHCK1234A1Z5',
          'Dharm Kanta #14',
          'Mon-Sat: 06:00 AM - 07:00 PM',
          '05:00 PM',
          'Kanpur Kisan FPO',
          'XXXXXXXX9012',
          'SBIN0001234',
          'State Bank of India',
          'kanpurkisan@upi',
        ]
      );
    }

    const SAMPLE_SLIP_URL =
      'https://res.cloudinary.com/u9srh0kb/image/upload/v1798306513/krishimulya/receipts/sample-mandi-slip.svg';
    await client.query(
      `update public.price_reports set receipt_path = $1 where receipt_name is not null and receipt_path is null`,
      [SAMPLE_SLIP_URL]
    );
    if (farmerId) {
      await client.query(
        `update public.price_reports set reporter_id = $1
         where reporter_name = 'Ramesh Yadav' and reporter_id is null`,
        [farmerId]
      );
    }
    if (traderId) {
      await client.query(
        `update public.trader_offers set trader_id = $1 where buyer_name = 'Kanpur Kisan FPO' and trader_id is null`,
        [traderId]
      );
    }
    if (farmerId) {
      await client.query(
        `insert into public.notifications (user_id, title, body, type)
         select $1, v.title, v.body, v.type
         from (values
           ('Wheat Report Verified (+25 Trust)', 'Your Kanpur Mandi Wheat slip (₹2,450/q) was approved by Admin.', 'verified'),
           ('New FPO Buying Offer', 'Kanpur Kisan FPO is offering ₹2,465/q for Wheat Grade A (10–100q).', 'offer')
         ) as v(title, body, type)
         where not exists (
           select 1 from public.notifications n where n.user_id = $1 and n.title = v.title
         )`,
        [farmerId]
      );
    }
    if (adminId) {
      await client.query(
        `insert into public.notifications (user_id, title, body, type)
         select $1, '2 Suspicious Reports Flagged', 'Anomaly detector flagged submissions in Etawah and Unnao mandis.', 'alert'
         where not exists (
           select 1 from public.notifications n where n.user_id = $1 and n.title = '2 Suspicious Reports Flagged'
         )`,
        [adminId]
      );
    }

    if (verifierId) {
      await client.query(
        `insert into public.notifications (user_id, title, body, type)
         select $1, '2 Outlier Reports Need Review', 'Community consensus queue has flagged submissions in Etawah and Unnao mandis.', 'alert'
         where not exists (
           select 1 from public.notifications n where n.user_id = $1 and n.title = '2 Outlier Reports Need Review'
         )`,
        [verifierId]
      );
    }

    // Seed sample Trader Crop Demands idempotently
    if (traderId) {
      await client.query(
        `insert into public.crop_demands (trader_id, mandi_id, crop_id, grade, needed_qty_q, urgency, notes)
         select $1, m.id, c.id, v.grade, v.qty, v.urgency, v.notes
         from (values
           ('kanpur',  'wheat',  'A', 120, 'high',   'Urgent mill procurement — moisture < 12%, same-day payment'),
           ('unnao',   'potato', 'A', 200, 'medium', 'Cold-storage batch requirement this week'),
           ('kannauj', 'onion',  'A', 80,  'low',    'Clean red onion lots preferred')
         ) as v(mandi_slug, crop_slug, grade, qty, urgency, notes)
         join public.mandis m on m.slug = v.mandi_slug
         join public.crops c on c.slug = v.crop_slug
         where not exists (
           select 1 from public.crop_demands cd
           where cd.trader_id = $1 and cd.mandi_id = m.id and cd.crop_id = c.id and cd.notes = v.notes
         )`,
        [traderId]
      );
    }

    // Seed one initial sync_log entry if empty so /admin/sync shows clean status
    await client.query(
      `insert into public.sync_logs (source, status, records_fetched, records_upserted, error_message, started_at, finished_at)
       select 'agmarknet', 'skipped', 0, 0, 'DATA_GOV_API_KEY not configured yet. Using seeded Agmarknet baseline.', now(), now()
       where not exists (select 1 from public.sync_logs)`
    );

    // Optional past-dates-only demo_history backfill (run with: npm run db:setup -- --backfill-history)
    if (process.argv.includes('--backfill-history')) {
      const res = await client.query(`
        insert into public.official_prices (mandi_id, crop_id, grade, price_per_q, source, recorded_date)
        select
          base.mandi_id,
          base.crop_id,
          base.grade,
          greatest(
            100,
            round((base.price_per_q * (1 - gs.d * 0.0008 + sin(gs.d * 0.45 + (base.price_per_q::numeric % 10)) * 0.025 + cos(gs.d * 0.18) * 0.015)) / 5.0) * 5
          ),
          'demo_history',
          current_date - gs.d
        from (
          select distinct on (mandi_id, crop_id, grade) mandi_id, crop_id, grade, price_per_q
          from public.official_prices
          where recorded_date = current_date and source in ('agmarknet', 'seed')
          order by mandi_id, crop_id, grade, case when source = 'agmarknet' then 0 else 1 end asc
        ) base
        cross join generate_series(1, 29) as gs(d)
        on conflict (mandi_id, crop_id, grade, recorded_date, source) do nothing
      `);
      console.log(`[KrishiMulya DB Setup] Backfilled ${res.rowCount || 0} past-date demo_history rows.`);
    }

    const summary = await client.query(`
      select
        (select count(*) from public.profiles)::int as profiles,
        (select count(*) from public.crops)::int as crops,
        (select count(*) from public.mandis)::int as mandis,
        (select count(*) from public.official_prices)::int as official_prices,
        (select count(*) from public.price_reports)::int as price_reports,
        (select count(*) from public.trader_offers)::int as trader_offers,
        (select count(*) from public.crop_demands)::int as crop_demands,
        (select count(*) from public.report_votes)::int as report_votes,
        (select count(*) from public.sync_logs)::int as sync_logs
    `);
    console.log('[KrishiMulya DB Setup] Complete:', summary.rows[0]);
  } finally {
    await client.end();
  }
}

runSetup().catch((err) => {
  console.error('[KrishiMulya DB Setup] Failed:', err.message);
  process.exit(1);
});
