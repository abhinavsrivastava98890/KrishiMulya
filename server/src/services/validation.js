const ALLOWED_GRADES = new Set(['A', 'B', 'C']);
const ALLOWED_ROLES = new Set(['farmer', 'trader']);
const ALLOWED_REVIEW_STATUSES = new Set(['verified', 'flagged', 'rejected', 'pending']);

export function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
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

export function httpError(status, message, details = null) {
  const err = new Error(message);
  err.status = status;
  if (details) err.details = details;
  return err;
}
