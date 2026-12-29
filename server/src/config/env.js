import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const databaseUrl = (process.env.DATABASE_URL || process.env.DIRECT_URL || '').trim();
const directUrl = (process.env.DIRECT_URL || databaseUrl).trim();
const cloudinaryUrl = (process.env.CLOUDINARY_URL || '').trim();
const cloudinaryCloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
const cloudinaryApiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
const cloudinaryApiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();

export const isDatabaseConfigured = Boolean(databaseUrl);
export const isCloudinaryConfigured = Boolean(
  cloudinaryUrl || (cloudinaryCloudName && cloudinaryApiKey && cloudinaryApiSecret)
);

const rawJwtSecret = (process.env.JWT_SECRET || process.env.DEMO_SESSION_SECRET || '').trim();
const DEFAULT_JWT_SECRET = 'krishimulya-local-demo-secret-change-me';
export const isProduction = process.env.NODE_ENV === 'production';

if (isProduction && (!rawJwtSecret || rawJwtSecret === DEFAULT_JWT_SECRET)) {
  throw new Error(
    '[KrishiMulya] Missing or default JWT_SECRET in production. Set a strong JWT_SECRET in server/.env.'
  );
}

export const allowEmailAuth =
  process.env.ALLOW_EMAIL_AUTH === 'true' || (!isProduction && process.env.ALLOW_EMAIL_AUTH !== 'false');

export const showDemoAccounts =
  process.env.SHOW_DEMO_ACCOUNTS === 'true' ||
  (!(isProduction && isDatabaseConfigured) && process.env.SHOW_DEMO_ACCOUNTS !== 'false');

export const env = {
  port: Number(process.env.PORT) || 5001,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  databaseUrl,
  directUrl,
  cloudinaryUrl,
  cloudinaryCloudName,
  cloudinaryApiKey,
  cloudinaryApiSecret,
  cloudinaryFolder: (process.env.CLOUDINARY_FOLDER || 'krishimulya/receipts').trim(),
  dataGovApiKey: (process.env.DATA_GOV_API_KEY || '').trim(),
  agmarknetResourceId: (
    process.env.AGMARKNET_RESOURCE_ID || '9ef84268-d588-465a-a308-a864a43d0070'
  ).trim(),
  agmarknetState: (process.env.AGMARKNET_STATE || 'Uttar Pradesh').trim(),
  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
  geminiModel: (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim(),
  jwtSecret: rawJwtSecret || DEFAULT_JWT_SECRET,
  demoSessionSecret: rawJwtSecret || DEFAULT_JWT_SECRET,
  uploadsDir: path.resolve(__dirname, '../../uploads'),
};
