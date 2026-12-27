import { v2 as cloudinary } from 'cloudinary';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { env, isCloudinaryConfigured } from '../config/env.js';

if (isCloudinaryConfigured) {
  if (env.cloudinaryUrl) {
    // Parse cloudinary://api_key:api_secret@cloud_name cleanly
    const parsed = new URL(env.cloudinaryUrl);
    cloudinary.config({
      cloud_name: parsed.hostname,
      api_key: decodeURIComponent(parsed.username),
      api_secret: decodeURIComponent(parsed.password),
      secure: true,
    });
  } else {
    cloudinary.config({
      cloud_name: env.cloudinaryCloudName,
      api_key: env.cloudinaryApiKey,
      api_secret: env.cloudinaryApiSecret,
      secure: true,
    });
  }
}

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

function uploadBufferToCloudinary(buffer, { publicId, folder, resourceType = 'auto' }) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        public_id: publicId,
        resource_type: resourceType,
        overwrite: false,
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );
    stream.end(buffer);
  });
}

export async function saveReceiptFile(file) {
  if (!file || !file.buffer) return null;

  const hash = computeSha256(file.buffer);
  const ext = safeExt(file.originalname, file.mimetype);
  const baseName = `${Date.now()}-${hash.slice(0, 12)}`;
  const filename = `${baseName}${ext}`;

  if (isCloudinaryConfigured) {
    const result = await uploadBufferToCloudinary(file.buffer, {
      folder: env.cloudinaryFolder,
      publicId: baseName,
      resourceType: 'auto',
    });
    return {
      receiptPath: result.secure_url,
      receiptName: file.originalname || filename,
      receiptHash: hash,
      publicId: result.public_id,
    };
  }

  // Local fallback storage when CLOUDINARY_URL is not configured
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
  if (
    receiptPath.startsWith('/uploads/') ||
    receiptPath.startsWith('/assets/') ||
    receiptPath.startsWith('http://') ||
    receiptPath.startsWith('https://')
  ) {
    return receiptPath;
  }
  return null;
}

export { cloudinary };
