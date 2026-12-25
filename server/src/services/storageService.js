import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { env, isSupabaseConfigured } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';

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

  if (isSupabaseConfigured && supabaseAdmin) {
    const objectPath = `slips/${filename}`;
    const { error } = await supabaseAdmin.storage
      .from(env.receiptBucket)
      .upload(objectPath, file.buffer, {
        contentType: file.mimetype || 'image/jpeg',
        upsert: false,
      });
    if (error) {
      throw new Error(`Failed to upload receipt to Supabase Storage: ${error.message}`);
    }
    return {
      receiptPath: objectPath,
      receiptName: file.originalname || filename,
      receiptHash: hash,
    };
  }

  // Local Demo Fallback storage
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
  if (receiptPath.startsWith('/uploads/') || receiptPath.startsWith('http')) {
    return receiptPath;
  }
  if (isSupabaseConfigured && supabaseAdmin) {
    const { data, error } = await supabaseAdmin.storage
      .from(env.receiptBucket)
      .createSignedUrl(receiptPath, 60 * 30);
    if (!error && data?.signedUrl) return data.signedUrl;
  }
  return null;
}
