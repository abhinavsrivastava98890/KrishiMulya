import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { Icon } from '../../components/ui/Icon';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

const LOGIN_FARMLAND_URL =
  'https://res.cloudinary.com/u9srh0kb/image/upload/v1798306512/krishimulya/heroes/login-farmland.webp';

export function homeForRole(role) {
  if (role === 'admin') return '/admin';
  if (role === 'verifier') return '/verifier';
  if (role === 'trader') return '/trader';
  return '/farmer';
}

const DEMO_META = {
  farmer: {
    icon: 'agriculture',
    phone: '9839044556',
    subtitleEn: 'Kisan · +91 98390 44556',
    subtitleHi: 'किसान · +91 98390 44556',
  },
  trader: {
    icon: 'storefront',
    phone: '9839011220',
    subtitleEn: 'Trader/FPO · +91 98390 11220',
    subtitleHi: 'व्यापारी/FPO · +91 98390 11220',
  },
  verifier: {
    icon: 'verified_user',
    phone: '9839077889',
    subtitleEn: 'Verifier · +91 98390 77889',
    subtitleHi: 'सत्यापनकर्ता · +91 98390 77889',
  },
  admin: {
    icon: 'shield_person',
    phone: '9415099001',
    subtitleEn: 'Admin · +91 94150 99001',
    subtitleHi: 'एडमिन · +91 94150 99001',
  },
};

const COPY = {
  en: {
    heroBadge: 'Decentralised Mandi Network',
    heroTitle: 'Namaste, Kisan',
    heroSubtitle: 'Indian Mandi Prices, Made Simple.',
    statMandis: 'Connected Mandis',
    statReports: 'Verified Reports',
    phoneHeading: 'Enter mobile number',
    phoneSub: 'Simple & fast login with just your phone number. New farmers join automatically.',
    phoneLabel: 'Mobile Number',
    phoneHint: 'Enter your 10-digit Indian mobile number',
    sendOtp: 'Send OTP',
    sending: 'Sending OTP…',
    otpHeading: 'Enter 6-digit code',
    otpSubPrefix: 'We sent a code to',
    changeNumber: 'Change',
    demoOtpPrefix: 'Demo OTP (no SMS sent):',
    tapFillOtp: 'Fill code',
    verifyBtn: 'Verify & Continue',
    verifying: 'Verifying…',
    resendOtp: 'Resend OTP',
    resendIn: 'Resend in',
    demoHeading: 'Local Demo Mode (tap to autofill)',
    demoFilledStatus: 'Number filled',
    autofill: 'Autofill',
    filled: 'Filled',
    noEmailNote: 'No email or password needed',
  },
  hi: {
    heroBadge: 'विकेंद्रीकृत मंडी नेटवर्क',
    heroTitle: 'नमस्ते, किसान',
    heroSubtitle: 'भारतीय मंडी भाव, अब और सरल।',
    statMandis: 'जुड़ी हुई मंडियाँ',
    statReports: 'सत्यापित रिपोर्ट',
    phoneHeading: 'मोबाइल नंबर डालें',
    phoneSub: 'सिर्फ़ मोबाइल नंबर से आसान लॉगिन। नए किसान अपने आप जुड़ जाएँगे।',
    phoneLabel: 'मोबाइल नंबर',
    phoneHint: 'अपना 10 अंकों का मोबाइल नंबर लिखें',
    sendOtp: 'OTP भेजें',
    sending: 'OTP भेजा जा रहा है…',
    otpHeading: '6 अंकों का कोड डालें',
    otpSubPrefix: 'कोड भेजा गया:',
    changeNumber: 'बदलें',
    demoOtpPrefix: 'डेमो OTP (SMS नहीं जाता):',
    tapFillOtp: 'कोड भरें',
    verifyBtn: 'सत्यापित करें और आगे बढ़ें',
    verifying: 'जाँच हो रही है…',
    resendOtp: 'OTP फिर भेजें',
    resendIn: 'फिर भेजें:',
    demoHeading: 'लोकल डेमो मोड (ऑटोफिल के लिए टैप करें)',
    demoFilledStatus: 'नंबर भर दिया',
    autofill: 'ऑटोफिल',
    filled: 'भर दिया',
    noEmailNote: 'ईमेल या पासवर्ड की ज़रूरत नहीं',
  },
};

function formatDisplayPhone(digits) {
  if (!digits) return '';
  if (digits.length <= 5) return `+91 ${digits}`;
  return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
}

export function AuthPage() {
  const { sendOtp, verifyOtp, mode, demoAccounts, blockedMessage, clearBlockedMessage } = useAuth();
  const { lang, toggleLanguage } = useLanguage();
  const navigate = useNavigate();

  const c = COPY[lang] || COPY.en;
  const isHi = lang === 'hi';

  const [step, setStep] = useState('phone'); // 'phone' | 'otp'
  const [phoneDigits, setPhoneDigits] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [demoOtp, setDemoOtp] = useState('');
  const [displayPhone, setDisplayPhone] = useState('');
  const [resendTimer, setResendTimer] = useState(0);
  const [filledRole, setFilledRole] = useState(null);
  const [stats, setStats] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const otpRefs = useRef([]);

  useEffect(() => {
    apiRequest('/api/stats', { token: '' })
      .then((res) => setStats(res))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const timer = setInterval(() => {
      setResendTimer((t) => Math.max(0, t - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendTimer]);

  const selectLang = (target) => {
    if (lang !== target) toggleLanguage();
  };

  const handlePhoneChange = (e) => {
    const clean = e.target.value.replace(/\D/g, '').slice(0, 10);
    setPhoneDigits(clean);
    if (filledRole) setFilledRole(null);
    if (error) setError('');
  };

  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    if (phoneDigits.length !== 10) {
      setError(
        isHi ? 'कृपया सही 10 अंकों का मोबाइल नंबर डालें।' : 'Please enter a valid 10-digit mobile number.'
      );
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await sendOtp({ phone: phoneDigits });
      setDisplayPhone(res.displayPhone || formatDisplayPhone(phoneDigits));
      setDemoOtp(res.demoOtp || '');
      setOtpDigits(['', '', '', '', '', '']);
      setStep('otp');
      setResendTimer(30);
      setTimeout(() => otpRefs.current[0]?.focus(), 80);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOtpChange = (index, value) => {
    const clean = value.replace(/\D/g, '');
    if (!clean) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }
    if (clean.length > 1) {
      // Handle full paste across boxes
      const chars = clean.slice(0, 6).split('');
      setOtpDigits((prev) => {
        const next = [...prev];
        chars.forEach((ch, i) => {
          if (i < 6) next[i] = ch;
        });
        return next;
      });
      const focusIdx = Math.min(5, chars.length);
      otpRefs.current[focusIdx]?.focus();
      return;
    }
    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = clean;
      return next;
    });
    if (error) setError('');
    if (index < 5) otpRefs.current[index + 1]?.focus();
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const fillDemoOtp = () => {
    if (!demoOtp) return;
    setOtpDigits(demoOtp.slice(0, 6).split(''));
    setError('');
    otpRefs.current[5]?.focus();
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const code = otpDigits.join('');
    if (code.length !== 6) {
      setError(isHi ? 'कृपया पूरा 6 अंकों का कोड डालें।' : 'Please enter all 6 digits of the OTP.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const user = await verifyOtp({ phone: phoneDigits, otp: code });
      navigate(homeForRole(user?.role), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const prefillDemo = (acct) => {
    const num = acct.phone || DEMO_META[acct.role]?.phone || '';
    setStep('phone');
    setPhoneDigits(num.replace(/\D/g, '').slice(-10));
    setFilledRole(acct.role);
    setError('');
  };

  return (
    <div className="login-font-body min-h-dvh lg:h-dvh lg:overflow-hidden bg-white text-[#1A1C1A]">
      <main className="w-full min-h-dvh lg:h-full bg-white grid grid-cols-1 lg:grid-cols-12">
        {/* Left Editorial Showcase Panel */}
        <section className="lg:col-span-5 relative min-h-[340px] sm:min-h-[380px] lg:min-h-0 lg:h-full flex flex-col justify-between p-6 lg:p-10 bg-[#002717] overflow-hidden">
          <img
            src={LOGIN_FARMLAND_URL}
            alt="Lush Indian agricultural farmland at morning sunrise"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(180deg, rgba(0,39,23,0.80) 0%, rgba(0,39,23,0.25) 48%, rgba(0,39,23,0.95) 100%)',
            }}
          />

          {/* Top Brand & Language Bar */}
          <header className="relative z-10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-[8px] bg-white/15 border border-white/25 backdrop-blur-sm flex items-center justify-center text-white shrink-0">
                <Icon name="eco" className="text-[20px]" />
              </div>
              <span className="login-font-display text-[18px] leading-none font-semibold text-white tracking-tight">
                {isHi ? 'कृषिमूल्य' : 'KrishiMulya'}
              </span>
            </div>

            <div
              role="group"
              aria-label="Language selection"
              className="inline-flex items-center p-0.5 rounded-full bg-white/15 border border-white/25 backdrop-blur-sm shrink-0"
            >
              <button
                type="button"
                onClick={() => selectLang('en')}
                aria-pressed={!isHi}
                className={`px-3 py-1 rounded-full text-[12px] leading-4 font-semibold transition-colors ${
                  !isHi ? 'bg-white text-[#002717]' : 'text-white hover:bg-white/10'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => selectLang('hi')}
                aria-pressed={isHi}
                className={`px-3 py-1 rounded-full text-[12px] leading-4 font-semibold transition-colors ${
                  isHi ? 'bg-white text-[#002717]' : 'text-white hover:bg-white/10'
                }`}
              >
                हिं
              </button>
            </div>
          </header>

          {/* Bottom Editorial Copy & Trust Metrics */}
          <div className="relative z-10 flex flex-col gap-6 pt-8">
            <div className="flex flex-col gap-2">
              <div className="inline-flex items-center gap-1.5 text-[#D8F3E3] text-[12px] leading-4 font-semibold tracking-[0.2px]">
                <Icon name="verified" className="text-[16px]" />
                <span>{c.heroBadge}</span>
              </div>
              <h1 className="login-font-display text-[32px] leading-[38px] lg:text-[44px] lg:leading-[50px] tracking-[-0.5px] lg:tracking-[-0.75px] font-bold text-white text-balance">
                {c.heroTitle}
              </h1>
              <p className="text-[16px] leading-6 font-normal text-[#D8F3E3] text-pretty max-w-sm">
                {c.heroSubtitle}
              </p>
              <div className="w-12 h-1 rounded-full bg-[#FEF3C7] mt-1" />
            </div>

            <div className="border-t border-white/20 pt-4 grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-0.5">
                <span className="login-font-display text-[24px] leading-[30px] tracking-[-0.25px] font-semibold text-white tabular-nums">
                  {stats ? stats.mandisCount : '—'}
                </span>
                <span className="text-[12px] leading-[14px] tracking-[0.3px] font-medium text-[#D8F3E3]">
                  {c.statMandis}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="login-font-display text-[24px] leading-[30px] tracking-[-0.25px] font-semibold text-white tabular-nums">
                  {stats ? stats.verifiedReportsCount : '—'}
                </span>
                <span className="text-[12px] leading-[14px] tracking-[0.3px] font-medium text-[#D8F3E3]">
                  {c.statReports}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Right Phone OTP Authentication Panel */}
        <section className="lg:col-span-7 lg:h-full lg:overflow-y-auto px-6 py-7 sm:px-10 sm:py-8 lg:px-14 lg:py-6 flex flex-col justify-center bg-white">
          <div className="w-full max-w-[480px] mx-auto flex flex-col gap-5">
            {/* Simple Pill Indicator */}
            <div className="inline-flex items-center gap-1.5 self-start px-3 py-1 rounded-full bg-[#D5E7DA]/65 text-[#14532D] text-[12px] font-medium">
              <Icon name="phone_android" className="text-[15px]" />
              <span>{c.noEmailNote}</span>
            </div>

            {/* Heading */}
            <div className="flex flex-col gap-1.5">
              <h2 className="login-font-display text-[26px] leading-[32px] tracking-[-0.25px] font-semibold text-[#1A1C1A]">
                {step === 'phone' ? c.phoneHeading : c.otpHeading}
              </h2>
              {step === 'phone' ? (
                <p className="text-[14.5px] leading-5 text-[#414943] text-pretty">
                  {c.phoneSub}
                </p>
              ) : (
                <p className="text-[14.5px] leading-5 text-[#414943] flex items-center gap-2 flex-wrap">
                  <span>
                    {c.otpSubPrefix}{' '}
                    <strong className="font-semibold text-[#1A1C1A] tabular-nums">
                      {displayPhone}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setStep('phone');
                      setError('');
                    }}
                    className="text-[#002717] font-semibold underline hover:opacity-80"
                  >
                    {c.changeNumber}
                  </button>
                </p>
              )}
            </div>

            {(error || blockedMessage) && (
              <div
                role="alert"
                className="p-3 rounded-[12px] bg-[#FFDAD6] text-[#93000A] text-[14px] leading-5 flex items-start justify-between gap-2"
              >
                <span>{error || blockedMessage}</span>
                {blockedMessage && !error && (
                  <button
                    type="button"
                    onClick={clearBlockedMessage}
                    className="text-xs underline shrink-0"
                  >
                    Dismiss
                  </button>
                )}
              </div>
            )}

            {step === 'phone' ? (
              <form onSubmit={handleSendOtp} className="flex flex-col gap-4">
                <label className="flex flex-col gap-1.5 w-full">
                  <span className="text-[13px] leading-4 font-semibold text-[#1A1C1A]">
                    {c.phoneLabel}
                  </span>
                  <div className="flex items-stretch rounded-[14px] bg-[#F3F4F0] border border-[#C1C8C2] focus-within:bg-white focus-within:border-[#002717] focus-within:ring-2 focus-within:ring-[#002717]/20 transition-all overflow-hidden">
                    <span className="inline-flex items-center gap-1.5 px-4 border-r border-[#C1C8C2] text-[16px] font-semibold text-[#002717] bg-[#EEEEEB]/70 select-none shrink-0">
                      <span>🇮🇳</span>
                      <span>+91</span>
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      maxLength={10}
                      required
                      value={phoneDigits}
                      onChange={handlePhoneChange}
                      placeholder="98390 44556"
                      className="flex-1 min-w-0 px-4 py-3.5 bg-transparent border-0 text-[20px] font-medium tracking-[0.08em] text-[#1A1C1A] placeholder:text-[#414943]/45 tabular-nums focus:ring-0 focus:outline-none"
                    />
                  </div>
                  <span className="text-[12px] text-[#414943]">{c.phoneHint}</span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[14px] bg-[#002717] text-white text-[15px] leading-5 font-semibold hover:bg-[#143D2B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#002717] focus-visible:ring-offset-2 active:scale-[0.99] disabled:opacity-60 transition-all"
                >
                  <span>{submitting ? c.sending : c.sendOtp}</span>
                  {!submitting && <Icon name="arrow_forward" className="text-[19px]" />}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="flex flex-col gap-4">
                <div className="grid grid-cols-6 gap-2 sm:gap-3">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        otpRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={digit}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      aria-label={`OTP digit ${idx + 1}`}
                      className="w-full aspect-square max-h-[60px] text-center rounded-[14px] bg-[#F3F4F0] border border-[#C1C8C2] text-[22px] font-semibold text-[#002717] tabular-nums focus:bg-white focus:border-[#002717] focus:ring-2 focus:ring-[#002717]/20 focus:outline-none transition-all"
                    />
                  ))}
                </div>

                {demoOtp && (
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-[12px] bg-[#FEF3C7] border border-[#946308]/20 text-[#78350F] text-[13px]">
                    <span className="truncate">
                      {c.demoOtpPrefix}{' '}
                      <strong className="font-mono font-semibold tracking-wider">{demoOtp}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={fillDemoOtp}
                      className="px-3 py-1 rounded-[8px] bg-white text-[#78350F] border border-[#946308]/25 text-[12px] font-semibold shrink-0 hover:bg-[#FFFBEB]"
                    >
                      {c.tapFillOtp}
                    </button>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[14px] bg-[#002717] text-white text-[15px] leading-5 font-semibold hover:bg-[#143D2B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#002717] focus-visible:ring-offset-2 active:scale-[0.99] disabled:opacity-60 transition-all"
                >
                  <span>{submitting ? c.verifying : c.verifyBtn}</span>
                  {!submitting && <Icon name="arrow_forward" className="text-[19px]" />}
                </button>

                <div className="flex items-center justify-center">
                  {resendTimer > 0 ? (
                    <span className="text-[13px] text-[#414943] tabular-nums">
                      {c.resendIn} {resendTimer}s
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSendOtp}
                      className="text-[13px] font-semibold text-[#002717] hover:underline"
                    >
                      {c.resendOtp}
                    </button>
                  )}
                </div>
              </form>
            )}

            {/* Quick Test Accounts Autofill Section (hidden in production) */}
            {demoAccounts.length > 0 && (
              <div className="flex flex-col gap-2 pt-3 border-t border-[#C1C8C2]">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-[#414943]">
                    <Icon name="info" className="text-[16px]" />
                    <span className="text-[12px] leading-4 tracking-[0.2px] font-semibold">
                      {c.demoHeading}
                    </span>
                  </div>
                  {filledRole && (
                    <span className="font-mono text-[12px] leading-4 font-medium text-[#166534]">
                      {c.demoFilledStatus}
                    </span>
                  )}
                </div>

                <div className="rounded-[16px] bg-[#F3F4F0] border border-[#C1C8C2] p-1.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {demoAccounts.map((a) => {
                    const meta = DEMO_META[a.role] || DEMO_META.farmer;
                    const isFilled = filledRole === a.role;
                    return (
                      <article
                        key={a.role}
                        className="px-3 py-2 rounded-[12px] bg-white border border-[#C1C8C2] flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-8 h-8 rounded-[8px] bg-[#D5E7DA] text-[#1E2D24] flex items-center justify-center shrink-0">
                            <Icon name={meta.icon} className="text-[17px]" />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <h3 className="text-[13px] leading-4 font-semibold text-[#1A1C1A] truncate">
                              {a.label.split(' (')[0]}
                            </h3>
                            <p className="text-[11px] leading-[14px] font-medium text-[#414943] truncate tabular-nums">
                              {isHi ? meta.subtitleHi : meta.subtitleEn}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => prefillDemo(a)}
                          className={`px-2.5 py-1.5 rounded-[8px] text-[11.5px] leading-4 font-semibold shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#002717] ${
                            isFilled
                              ? 'bg-[#DCFCE7] text-[#14532D]'
                              : 'bg-[#D5E7DA] text-[#1E2D24] hover:bg-[#DDE4DD]'
                          }`}
                        >
                          {isFilled ? c.filled : c.autofill}
                        </button>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            <Link
              to="/arbitrage"
              className="flex items-center justify-between gap-2 rounded-[14px] border border-[#002717]/12 bg-[#F1F6EE] px-3.5 py-2.5 text-[#002717] transition hover:bg-[#E7F0DF]"
            >
              <span className="inline-flex items-center gap-2 text-[13px] font-medium">
                <Icon name="swap_horiz" className="text-[18px] text-[#4A8C3C]" />
                {isHi ? 'बिना लॉगिन लाइव APMC आर्बिट्राज देखें' : 'Explore Live APMC Arbitrage Dashboard'}
              </span>
              <Icon name="arrow_forward" className="text-[17px] text-[#4A8C3C]" />
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
