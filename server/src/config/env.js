import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
const supabaseAnonKey = (process.env.SUPABASE_ANON_KEY || '').trim();
const supabaseServiceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabaseAnonKey && supabaseServiceRoleKey
);

export const env = {
  port: Number(process.env.PORT) || 5000,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  supabaseUrl,
  supabaseAnonKey,
  supabaseServiceRoleKey,
  receiptBucket: process.env.SUPABASE_RECEIPT_BUCKET || 'receipts',
  demoSessionSecret:
    process.env.DEMO_SESSION_SECRET || 'krishimulya-local-demo-secret-change-me',
  uploadsDir: path.resolve(__dirname, '../../uploads'),
};
