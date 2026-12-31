import { Router } from 'express';
import multer from 'multer';
import { allowEmailAuth, isDatabaseConfigured, showDemoAccounts } from '../config/env.js';
import {
  hashDemoPassword,
  sanitizeProfile,
  signDemoToken,
  verifyPassword,
} from '../data/demoStore.js';
import { requireAuth } from '../middleware/auth.js';
import {
  consumeOtpCode,
  createProfile,
  getProfileByEmail,
  getProfileByPhone,
  getTraderProfileSummary,
  saveOtpCode,
  updateProfile,
} from '../services/repository.js';
import {
  cleanText,
  httpError,
  isSafeUrl,
  isValidEmail,
  normalizeIndianPhone,
  normalizeRoleForSignup,
} from '../services/validation.js';
import { uploadImageBuffer } from '../services/storageService.js';

const router = Router();
const profileImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(httpError(400, 'Profile photo must be JPG, PNG, or WebP.'));
  },
});
const DEMO_OTP_CODE = '123456';
const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_COOLDOWN_MS = 30 * 1000;
const IP_WINDOW_MS = 15 * 60 * 1000;
const IP_MAX_REQUESTS = 10;
const otpPhoneLastSent = new Map();
const otpIpBuckets = new Map();

function checkOtpRateLimit(phoneE164, ip) {
  const now = Date.now();
  if (otpPhoneLastSent.size > 500) {
    for (const [k, ts] of otpPhoneLastSent) {
      if (now - ts >= OTP_COOLDOWN_MS) otpPhoneLastSent.delete(k);
    }
  }
  if (otpIpBuckets.size > 500) {
    for (const [k, arr] of otpIpBuckets) {
      const fresh = arr.filter((ts) => now - ts < IP_WINDOW_MS);
      if (fresh.length) otpIpBuckets.set(k, fresh);
      else otpIpBuckets.delete(k);
    }
  }
  const lastSent = otpPhoneLastSent.get(phoneE164) || 0;
  if (now - lastSent < OTP_COOLDOWN_MS) {
    const waitSec = Math.ceil((OTP_COOLDOWN_MS - (now - lastSent)) / 1000);
    throw httpError(429, `Please wait ${waitSec}s before requesting another OTP.`);
  }

  const key = ip || 'unknown';
  const bucket = (otpIpBuckets.get(key) || []).filter((ts) => now - ts < IP_WINDOW_MS);
  if (bucket.length >= IP_MAX_REQUESTS) {
    throw httpError(429, 'Too many OTP requests from this network. Please try again later.');
  }
  bucket.push(now);
  otpIpBuckets.set(key, bucket);
  otpPhoneLastSent.set(phoneE164, now);
}

function currentMode() {
  return isDatabaseConfigured ? 'postgres' : 'demo';
}

const TEST_ACCOUNTS = [
  {
    role: 'farmer',
    email: 'farmer@krishimulya.in',
    phone: '9839044556',
    label: 'Farmer (Ramesh Yadav)',
  },
  {
    role: 'trader',
    email: 'trader@krishimulya.in',
    phone: '9839011220',
    label: 'Trader/FPO (Kanpur Kisan FPO)',
  },
  {
    role: 'verifier',
    email: 'verifier@krishimulya.in',
    phone: '9839077889',
    label: 'Community Verifier (Satyendra Tiwari)',
  },
  {
    role: 'admin',
    email: 'admin@krishimulya.in',
    phone: '9415099001',
    label: 'System Admin (Governance Desk)',
  },
];

router.get('/auth/mode', (_req, res) => {
  res.json({
    mode: currentMode(),
    demoAccounts: showDemoAccounts ? TEST_ACCOUNTS : [],
  });
});

router.post('/auth/otp/send', async (req, res, next) => {
  try {
    const parsed = normalizeIndianPhone(req.body?.phone);
    if (!parsed) {
      throw httpError(400, 'Please enter a valid 10-digit mobile number.');
    }

    checkOtpRateLimit(parsed.e164, req.ip || req.headers['x-forwarded-for']);
    await saveOtpCode(parsed.e164, DEMO_OTP_CODE, OTP_TTL_MS);

    res.json({
      ok: true,
      phone: parsed.e164,
      displayPhone: parsed.display,
      demoOtp: showDemoAccounts ? DEMO_OTP_CODE : undefined,
      mode: currentMode(),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/auth/otp/verify', async (req, res, next) => {
  try {
    const parsed = normalizeIndianPhone(req.body?.phone);
    const otp = String(req.body?.otp || '').replace(/\D/g, '');
    if (!parsed) throw httpError(400, 'Please enter a valid 10-digit mobile number.');
    if (otp.length !== 6) throw httpError(400, 'Please enter the 6-digit OTP code.');

    const check = await consumeOtpCode(parsed.e164, otp);
    if (!check.ok) {
      throw httpError(
        401,
        check.reason === 'expired'
          ? 'OTP expired. Please request a new code.'
          : 'Incorrect OTP. Please try again.'
      );
    }

    let user = await getProfileByPhone(parsed.e164);
    let isNewUser = false;

    if (!user) {
      isNewUser = true;
      user = await createProfile({
        email: null,
        phone: parsed.e164,
        password_hash: null,
        full_name: `Kisan ${parsed.local.slice(-4)}`,
        role: 'farmer',
        district: 'Kanpur Dehat, UP',
        lat: 26.407,
        lng: 80.0256,
        trust_score: 60,
        language: 'en',
        organization_name: null,
        avatar_url:
          'https://res.cloudinary.com/u9srh0kb/image/upload/v1798306490/krishimulya/avatars/default-farmer.webp',
      });
    }

    if (user?.is_blocked) {
      throw httpError(
        403,
        user.blocked_reason
          ? `Account suspended: ${user.blocked_reason}`
          : 'Account suspended. Contact support.'
      );
    }

    const token = signDemoToken({ sub: user.id, role: user.role });
    res.json({ token, user: sanitizeProfile(user), mode: currentMode(), isNewUser });
  } catch (err) {
    next(err);
  }
});

router.post('/auth/login', async (req, res, next) => {
  try {
    if (!allowEmailAuth) {
      throw httpError(403, 'Email/password login is disabled. Please sign in with Phone OTP.');
    }
    const email = cleanText(req.body?.email, 120).toLowerCase();
    const password = String(req.body?.password || '');
    if (!isValidEmail(email) || !password) {
      throw httpError(400, 'Please enter a valid email and password.');
    }

    const user = await getProfileByEmail(email);
    if (!user || !verifyPassword(password, user.password_hash)) {
      throw httpError(401, 'Invalid email or password.');
    }
    if (user.is_blocked) {
      throw httpError(
        403,
        user.blocked_reason
          ? `Account suspended: ${user.blocked_reason}`
          : 'Account suspended. Contact support.'
      );
    }
    const token = signDemoToken({ sub: user.id, role: user.role });
    res.json({ token, user: sanitizeProfile(user), mode: currentMode() });
  } catch (err) {
    next(err);
  }
});

router.post('/auth/signup', async (req, res, next) => {
  try {
    if (!allowEmailAuth) {
      throw httpError(403, 'Email signup is disabled. Please sign in with Phone OTP.');
    }
    const email = cleanText(req.body?.email, 120).toLowerCase();
    const password = String(req.body?.password || '');
    const fullName = cleanText(req.body?.fullName, 80);
    const phone = normalizeIndianPhone(req.body?.phone)?.e164 || cleanText(req.body?.phone, 24) || null;
    const district = cleanText(req.body?.district, 80) || 'Kanpur Dehat, UP';
    const organizationName = cleanText(req.body?.organizationName, 100) || null;
    const role = normalizeRoleForSignup(req.body?.role);

    if (!isValidEmail(email)) throw httpError(400, 'Please enter a valid email address.');
    if (password.length < 6) throw httpError(400, 'Password must be at least 6 characters.');
    if (!fullName) throw httpError(400, 'Full name is required.');

    const existing = await getProfileByEmail(email);
    if (existing) throw httpError(409, 'An account with this email already exists.');

    const newUser = await createProfile({
      email,
      password_hash: hashDemoPassword(password),
      full_name: fullName,
      phone,
      role,
      district,
      lat: 26.407,
      lng: 80.0256,
      trust_score: 60,
      language: 'en',
      organization_name: organizationName,
      avatar_url:
        'https://res.cloudinary.com/u9srh0kb/image/upload/v1798306490/krishimulya/avatars/default-farmer.webp',
    });

    const token = signDemoToken({ sub: newUser.id, role: newUser.role });
    res.status(201).json({ token, user: sanitizeProfile(newUser), mode: currentMode() });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const traderProfile =
      req.user.role === 'trader' ? await getTraderProfileSummary(req.user.id) : null;
    res.json({ user: req.user, traderProfile, mode: currentMode() });
  } catch (err) {
    next(err);
  }
});

router.patch('/me', requireAuth, profileImageUpload.single('avatar'), async (req, res, next) => {
  try {
    const patch = {};
    if (req.body?.fullName !== undefined) {
      const name = cleanText(req.body.fullName, 80);
      if (!name) throw httpError(400, 'Full name cannot be empty.');
      patch.full_name = name;
    }
    if (req.body?.district !== undefined) patch.district = cleanText(req.body.district, 80);
    if (req.body?.address !== undefined) patch.address = cleanText(req.body.address, 240) || null;
    if (req.body?.phone !== undefined) {
      const rawPhone = String(req.body.phone || '').trim();
      if (!rawPhone) {
        patch.phone = null;
      } else {
        const norm = normalizeIndianPhone(rawPhone);
        if (!norm) throw httpError(400, 'Please enter a valid 10-digit Indian mobile number.');
        patch.phone = norm.e164;
      }
    }
    if (req.body?.organizationName !== undefined) {
      patch.organization_name = cleanText(req.body.organizationName, 100) || null;
    }
    const textFields = {
      registeredBusinessName: ['registered_business_name', 100],
      shopOwnerName: ['shop_owner_name', 80],
      shopPhone: ['shop_phone', 24],
      shopAddress: ['shop_address', 240],
      mandiLicenseNumber: ['mandi_license_number', 80],
      gstin: ['gstin', 20],
      weighbridgeName: ['weighbridge_name', 100],
      operatingHours: ['operating_hours', 120],
      acceptingLotsAfter: ['accepting_lots_after', 80],
      bankAccountName: ['bank_account_name', 100],
      bankAccountNumber: ['bank_account_number', 32],
      bankIfsc: ['bank_ifsc', 20],
      bankName: ['bank_name', 100],
      upiId: ['upi_id', 100],
    };
    for (const [bodyKey, [column, maxLength]] of Object.entries(textFields)) {
      if (req.body?.[bodyKey] !== undefined) {
        patch[column] = cleanText(req.body[bodyKey], maxLength) || null;
      }
    }
    if (req.body?.avatarUrl !== undefined) {
      const rawUrl = cleanText(req.body.avatarUrl, 500);
      if (!rawUrl) {
        patch.avatar_url = null;
      } else if (!isSafeUrl(rawUrl)) {
        throw httpError(400, 'Avatar URL must be an https/http URL or a local /uploads/ or /assets/ path.');
      } else {
        patch.avatar_url = rawUrl;
      }
    }
    if (req.file) {
      patch.avatar_url = await uploadImageBuffer(req.file, {
        folder: 'krishimulya/avatars',
        prefix: 'profile',
      });
    }
    if (req.body?.mandiLicenseExpiry !== undefined) {
      const value = String(req.body.mandiLicenseExpiry || '').trim();
      if (value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw httpError(400, 'Enter a valid license expiry date.');
      }
      patch.mandi_license_expiry = value || null;
    }
    for (const [bodyKey, column] of [
      ['moistureTestingAvailable', 'moisture_testing_available'],
      ['paymentImmediateCash', 'payment_immediate_cash'],
      ['paymentUpi', 'payment_upi'],
      ['paymentRtgsNeft', 'payment_rtgs_neft'],
      ['smsAlerts', 'sms_alerts'],
      ['whatsappAlerts', 'whatsapp_alerts'],
      ['autoAcceptInquiries', 'auto_accept_inquiries'],
    ]) {
      if (req.body?.[bodyKey] !== undefined) {
        if (typeof req.body[bodyKey] !== 'boolean') {
          throw httpError(400, `${bodyKey} must be true or false.`);
        }
        patch[column] = req.body[bodyKey];
      }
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

router.patch('/me/password', requireAuth, async (req, res, next) => {
  try {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    if (!currentPassword || !newPassword) {
      throw httpError(400, 'Current and new passwords are required.');
    }
    if (newPassword.length < 6) {
      throw httpError(400, 'New password must be at least 6 characters.');
    }
    const authProfile = req.user.email ? await getProfileByEmail(req.user.email) : null;
    if (!authProfile?.password_hash || !verifyPassword(currentPassword, authProfile.password_hash)) {
      throw httpError(401, 'Current password is incorrect.');
    }
    const updated = await updateProfile(req.user.id, {
      password_hash: hashDemoPassword(newPassword),
    });
    res.json({ ok: true, user: updated, message: 'Password changed successfully.' });
  } catch (err) {
    next(err);
  }
});

export default router;
