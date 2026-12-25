import { Router } from 'express';
import { isSupabaseConfigured } from '../config/env.js';
import { supabaseAdmin, supabasePublic } from '../config/supabase.js';
import {
  demoStore,
  generateId,
  hashDemoPassword,
  sanitizeProfile,
  signDemoToken,
  verifyPassword,
} from '../data/demoStore.js';
import { requireAuth } from '../middleware/auth.js';
import { getProfileById, updateProfile } from '../services/repository.js';
import {
  cleanText,
  httpError,
  isValidEmail,
  normalizeRoleForSignup,
} from '../services/validation.js';

const router = Router();

router.get('/auth/mode', (_req, res) => {
  res.json({
    mode: isSupabaseConfigured ? 'supabase' : 'demo',
    demoAccounts: isSupabaseConfigured
      ? []
      : [
          { role: 'farmer', email: 'farmer@krishimulya.in', label: 'Farmer (Ramesh Yadav)' },
          { role: 'trader', email: 'trader@krishimulya.in', label: 'Trader/FPO (Kanpur Kisan FPO)' },
          { role: 'admin', email: 'admin@krishimulya.in', label: 'Admin (Moderation Desk)' },
        ],
  });
});

router.post('/auth/login', async (req, res, next) => {
  try {
    const email = cleanText(req.body?.email, 120).toLowerCase();
    const password = String(req.body?.password || '');
    if (!isValidEmail(email) || !password) {
      throw httpError(400, 'Please enter a valid email and password.');
    }

    if (isSupabaseConfigured && supabasePublic) {
      const { data, error } = await supabasePublic.auth.signInWithPassword({ email, password });
      if (error || !data?.session?.access_token) {
        throw httpError(401, error?.message || 'Invalid email or password.');
      }
      const profile = await getProfileById(data.user.id);
      if (!profile) throw httpError(404, 'User profile not found in database.');
      return res.json({
        token: data.session.access_token,
        user: profile,
        mode: 'supabase',
      });
    }

    const user = demoStore.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !verifyPassword(password, user.password_hash)) {
      throw httpError(401, 'Invalid email or password.');
    }
    const token = signDemoToken({ sub: user.id, role: user.role });
    res.json({ token, user: sanitizeProfile(user), mode: 'demo' });
  } catch (err) {
    next(err);
  }
});

router.post('/auth/signup', async (req, res, next) => {
  try {
    const email = cleanText(req.body?.email, 120).toLowerCase();
    const password = String(req.body?.password || '');
    const fullName = cleanText(req.body?.fullName, 80);
    const phone = cleanText(req.body?.phone, 24) || null;
    const district = cleanText(req.body?.district, 80) || 'Kanpur Dehat, UP';
    const organizationName = cleanText(req.body?.organizationName, 100) || null;
    const role = normalizeRoleForSignup(req.body?.role);

    if (!isValidEmail(email)) throw httpError(400, 'Please enter a valid email address.');
    if (password.length < 6) throw httpError(400, 'Password must be at least 6 characters.');
    if (!fullName) throw httpError(400, 'Full name is required.');

    if (isSupabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          phone,
          role,
          district,
          organization_name: organizationName,
        },
      });
      if (error || !data?.user) {
        throw httpError(400, error?.message || 'Unable to create account.');
      }

      const { data: loginData, error: loginError } = await supabasePublic.auth.signInWithPassword({
        email,
        password,
      });
      if (loginError || !loginData?.session?.access_token) {
        throw httpError(201, 'Account created. Please sign in.');
      }
      const profile = await getProfileById(data.user.id);
      return res.status(201).json({
        token: loginData.session.access_token,
        user: profile,
        mode: 'supabase',
      });
    }

    if (demoStore.users.some((u) => u.email.toLowerCase() === email)) {
      throw httpError(409, 'An account with this email already exists.');
    }

    const newUser = {
      id: generateId('user'),
      email,
      password_hash: hashDemoPassword(password),
      full_name: fullName,
      phone,
      role,
      district,
      lat: 26.407,
      lng: 80.0256,
      trust_score: role === 'trader' ? 70 : 60,
      language: 'en',
      organization_name: organizationName,
      avatar_url: '/assets/farmer-avatar.webp',
      created_at: new Date().toISOString(),
    };
    demoStore.users.push(newUser);
    const token = signDemoToken({ sub: newUser.id, role: newUser.role });
    res.status(201).json({ token, user: sanitizeProfile(newUser), mode: 'demo' });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user, mode: isSupabaseConfigured ? 'supabase' : 'demo' });
});

router.patch('/me', requireAuth, async (req, res, next) => {
  try {
    const patch = {};
    if (req.body?.fullName !== undefined) {
      const name = cleanText(req.body.fullName, 80);
      if (!name) throw httpError(400, 'Full name cannot be empty.');
      patch.full_name = name;
    }
    if (req.body?.district !== undefined) patch.district = cleanText(req.body.district, 80);
    if (req.body?.phone !== undefined) patch.phone = cleanText(req.body.phone, 24) || null;
    if (req.body?.organizationName !== undefined) {
      patch.organization_name = cleanText(req.body.organizationName, 100) || null;
    }
    if (req.body?.language === 'en' || req.body?.language === 'hi') {
      patch.language = req.body.language;
    }
    const updated = await updateProfile(req.user.id, patch);
    res.json({ user: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
