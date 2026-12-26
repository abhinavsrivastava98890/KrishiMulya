import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const databaseUrl = (process.env.DATABASE_URL || process.env.DIRECT_URL || '').trim();
const directUrl = (process.env.DIRECT_URL || databaseUrl).trim();

export const isDatabaseConfigured = Boolean(databaseUrl);

export const env = {
  port: Number(process.env.PORT) || 5001,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  databaseUrl,
  directUrl,
  jwtSecret: (
    process.env.JWT_SECRET ||
    process.env.DEMO_SESSION_SECRET ||
    'krishimulya-local-demo-secret-change-me'
  ).trim(),
  demoSessionSecret: (
    process.env.JWT_SECRET ||
    process.env.DEMO_SESSION_SECRET ||
    'krishimulya-local-demo-secret-change-me'
  ).trim(),
  uploadsDir: path.resolve(__dirname, '../../uploads'),
};
