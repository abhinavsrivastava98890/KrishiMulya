const ALLOWED_GRADES = new Set(['A', 'B', 'C']);
const ALLOWED_ROLES = new Set(['farmer', 'trader']);
const ALLOWED_REVIEW_STATUSES = new Set(['verified', 'flagged', 'rejected', 'pending']);

export function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isSafeUrl(raw) {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/assets/')) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeIndianPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  const local = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  if (!/^\d{10}$/.test(local)) return null;
  return {
    local,
    e164: `+91${local}`,
    display: `+91 ${local.slice(0, 5)} ${local.slice(5)}`,
  };
}

export function normalizeGrade(grade, fallback = 'A') {
  const g = String(grade || fallback).trim().toUpperCase();
  return ALLOWED_GRADES.has(g) ? g : fallback;
}

export function normalizeRoleForSignup(role) {
  const r = String(role || 'farmer').trim().toLowerCase();
  return ALLOWED_ROLES.has(r) ? r : 'farmer';
}

export function normalizeReviewStatus(status) {
  const s = String(status || '').trim().toLowerCase();
  return ALLOWED_REVIEW_STATUSES.has(s) ? s : null;
}

export function toPositiveNumber(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function toNonNegativeNumber(value) {
  if (value === undefined || value === null || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

export function cleanText(value, maxLen = 240) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function toISTDateString(value = new Date()) {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
}

export function httpError(status, message, details = null) {
  const err = new Error(message);
  err.status = status;
  if (details) err.details = details;
  return err;
}
