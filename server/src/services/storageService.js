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

function validateFileMagicBytes(buffer, mimetype) {
  if (!buffer || buffer.length < 4) return false;
  if (mimetype === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimetype === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (mimetype === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mimetype === 'application/pdf') {
    return buffer.subarray(0, 4).toString('ascii') === '%PDF';
  }
  return false;
}

function assertValidMagicBytes(file) {
  if (!validateFileMagicBytes(file.buffer, file.mimetype)) {
    const err = new Error('File contents do not match the declared image/PDF format.');
    err.status = 400;
    throw err;
  }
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
  assertValidMagicBytes(file);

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

/**
 * Generic image upload helper (used by Admin catalog for crop icons).
 * Restricts uploads to images only and writes into the caller-specified folder.
 */
export async function uploadImageBuffer(file, { folder = 'krishimulya/crops', prefix = 'img' } = {}) {
  if (!file || !file.buffer) return null;
  const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);
  if (!allowed.has(file.mimetype)) {
    const err = new Error('Only JPG, PNG, or WebP images are allowed.');
    err.status = 400;
    throw err;
  }
  assertValidMagicBytes(file);

  const hash = computeSha256(file.buffer);
  const ext = safeExt(file.originalname, file.mimetype);
  const safePrefix = String(prefix || 'img').toLowerCase().replace(/[^a-z0-9-_]/g, '') || 'img';
  const baseName = `${safePrefix}-${Date.now()}-${hash.slice(0, 8)}`;
  const filename = `${baseName}${ext}`;

  if (isCloudinaryConfigured) {
    const result = await uploadBufferToCloudinary(file.buffer, {
      folder,
      publicId: baseName,
      resourceType: 'image',
    });
    return result.secure_url;
  }

  const subDirName = path.basename(String(folder || 'crops'));
  if (!subDirName || subDirName === '.' || subDirName === '..' || !/^[a-z0-9_-]+$/i.test(subDirName)) {
    const err = new Error('Invalid upload folder name.');
    err.status = 400;
    throw err;
  }
  const subDir = path.join(env.uploadsDir, subDirName);
  await fs.mkdir(subDir, { recursive: true });
  await fs.writeFile(path.join(subDir, filename), file.buffer);
  return `/uploads/${subDirName}/${filename}`;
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
