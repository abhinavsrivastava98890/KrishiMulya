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
