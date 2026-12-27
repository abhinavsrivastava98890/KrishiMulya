import { verifyDemoToken } from '../data/demoStore.js';
import { getProfileById } from '../services/repository.js';

function extractBearer(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

export async function resolveUser(req) {
  const token = extractBearer(req);
  if (!token) return null;

  const decoded = verifyDemoToken(token);
  if (!decoded?.sub) return null;
  return getProfileById(decoded.sub);
}

export async function requireAuth(req, res, next) {
  try {
    const user = await resolveUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }
    if (user.is_blocked) {
      return res.status(403).json({
        error: user.blocked_reason
          ? `Account suspended: ${user.blocked_reason}`
          : 'Account suspended. Contact support.',
        code: 'ACCOUNT_BLOCKED',
      });
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Requires role: ${roles.join(' or ')}.`,
      });
    }
    next();
  };
}

export function requireValidator(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  const ok =
    req.user.role === 'verifier' ||
    ((req.user.role === 'farmer' || req.user.role === 'trader') && Number(req.user.trust_score || 0) >= 80);
  if (!ok) {
    return res.status(403).json({
      error: 'Access denied. Requires Community Verifier role or Trust Score >= 80.',
    });
  }
  next();
}
