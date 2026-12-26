import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { env } from '../config/env.js';

export function computeSha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function safeExt(originalName, mimeType) {
  const ext = path.extname(originalName || '').toLowerCase();
  if (['.jpg', '.jpeg', '.png', '.webp', '.pdf'].includes(ext)) return ext;
  if (mimeType === 'image/png') return '.png';
  if (mimeType === 'image/webp') return '.webp';
  if (mimeType === 'application/pdf') return '.pdf';
  return '.jpg';
}

export async function saveReceiptFile(file) {
  if (!file || !file.buffer) return null;

  const hash = computeSha256(file.buffer);
  const ext = safeExt(file.originalname, file.mimetype);
  const filename = `${Date.now()}-${hash.slice(0, 12)}${ext}`;

  await fs.mkdir(env.uploadsDir, { recursive: true });
  const targetPath = path.join(env.uploadsDir, filename);
  await fs.writeFile(targetPath, file.buffer);
  return {
    receiptPath: `/uploads/${filename}`,
    receiptName: file.originalname || filename,
    receiptHash: hash,
  };
}

export async function resolveReceiptUrl(receiptPath) {
  if (!receiptPath) return null;
  if (receiptPath.startsWith('/uploads/') || receiptPath.startsWith('/assets/') || receiptPath.startsWith('http')) {
    return receiptPath;
  }
  return null;
}
