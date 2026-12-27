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
        organization_name: 'KrishiMulya Moderation Desk',
      },
    ];

    for (const u of seededUsers) {
      await client.query(
        `insert into public.profiles
          (email, phone, password_hash, full_name, role, district, lat, lng, trust_score, organization_name)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         on conflict (phone) where phone is not null do update set
           full_name = excluded.full_name,
           role = excluded.role,
           organization_name = excluded.organization_name`,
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
    const adminRes = await client.query(`select id from public.profiles where phone = '+919415099001'`);
    const farmerId = farmerRes.rows[0]?.id;
    const traderId = traderRes.rows[0]?.id;
    const adminId = adminRes.rows[0]?.id;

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

    const summary = await client.query(`
      select
        (select count(*) from public.profiles)::int as profiles,
        (select count(*) from public.crops)::int as crops,
        (select count(*) from public.mandis)::int as mandis,
        (select count(*) from public.official_prices)::int as official_prices,
        (select count(*) from public.price_reports)::int as price_reports,
        (select count(*) from public.trader_offers)::int as trader_offers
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
