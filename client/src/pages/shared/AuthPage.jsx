import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BottomWaves, BrushUnderline } from '../../components/ui/BrandMark';
import { HeroFieldArtwork } from '../../components/ui/HeroFieldArtwork';
import { Icon } from '../../components/ui/Icon';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export function homeForRole(role) {
  if (role === 'admin') return '/admin';
  if (role === 'trader') return '/trader';
  return '/farmer';
}

export function AuthPage() {
  const { login, signup, mode, demoAccounts } = useAuth();
  const { lang, t, toggleLanguage } = useLanguage();
  const navigate = useNavigate();

  const selectLang = (target) => {
    if (lang !== target) toggleLanguage();
  };

  const [tab, setTab] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [district, setDistrict] = useState('Kanpur Dehat, UP');
  const [organizationName, setOrganizationName] = useState('');
  const [role, setRole] = useState('farmer');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      let user;
      if (tab === 'login') {
        user = await login({ email, password });
      } else {
        user = await signup({
          email,
          password,
          fullName,
          phone,
          district,
          organizationName: role === 'trader' ? organizationName : '',
          role,
        });
      }
      navigate(homeForRole(user?.role), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const prefillDemo = (acct) => {
    const pwMap = {
      farmer: 'Farmer@123',
      trader: 'Trader@123',
      admin: 'Admin@123',
    };
    setTab('login');
    setEmail(acct.email);
    setPassword(pwMap[acct.role] || '');
    setError('');
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface-container p-0 sm:p-4">
      <div className="relative flex min-h-dvh w-full max-w-[430px] flex-col overflow-hidden bg-surface sm:min-h-0 sm:rounded-[28px] sm:border sm:border-white/90 sm:shadow-[0_24px_60px_-20px_rgba(24,57,40,0.22)] lg:min-h-[min(860px,calc(100dvh-2rem))] lg:max-h-[calc(100dvh-2rem)] lg:max-w-6xl lg:flex-row lg:rounded-[32px]">
        {/* Sunlit Wheat Hero Header */}
        <div className="relative h-[276px] w-full shrink-0 overflow-hidden bg-[#DCEAF0] lg:h-auto lg:w-[40%] lg:min-h-full">
          <div className="absolute inset-0">
            <HeroFieldArtwork />
          </div>
          <div className="absolute inset-0 hero-sky-scrim pointer-events-none" />

          {/* Floating Brand Pill (wordmark-only, no logo icon) */}
          <div className="relative z-20 px-3.5 pt-5">
            <div className="glass-header-pill rounded-full min-h-[52px] pl-5 pr-2 py-1.5 flex items-center justify-between gap-3">
              <span className="font-headline text-[18px] tracking-[-0.02em] leading-none truncate">
                {lang === 'hi' ? (
                  <span className="font-semibold text-[#183928]">{t.brand}</span>
                ) : (
                  <>
                    <span className="font-semibold text-[#183928]">Krishi</span>
                    <span className="font-normal text-[#4A8C3C]">Mulya</span>
                  </>
                )}
              </span>

              <div
                role="group"
                aria-label="Language switcher"
                className="inline-flex items-center p-[3px] rounded-full bg-[#183928]/[0.055] border border-[#183928]/[0.05] shrink-0"
              >
                <button
                  type="button"
                  onClick={() => selectLang('en')}
                  aria-pressed={lang === 'en'}
                  className={`h-[26px] px-2.5 rounded-full font-label text-[11px] leading-none transition-all ${
                    lang === 'en'
                      ? 'bg-white text-[#183928] font-medium shadow-[0_1px_4px_rgba(24,57,40,0.14)]'
                      : 'text-[#536559] font-normal hover:text-[#183928]'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => selectLang('hi')}
                  aria-pressed={lang === 'hi'}
                  className={`h-[26px] px-2.5 rounded-full font-label text-[11px] leading-none transition-all ${
                    lang === 'hi'
                      ? 'bg-white text-[#183928] font-medium shadow-[0_1px_4px_rgba(24,57,40,0.14)]'
                      : 'text-[#536559] font-normal hover:text-[#183928]'
                  }`}
                >
                  हिं
                </button>
              </div>
            </div>
          </div>

          <div className="relative z-10 px-5 pt-3.5 lg:px-9 lg:pt-12">
            <h1 className="font-headline text-[clamp(1.6rem,3vw,2.25rem)] leading-[1.1] font-semibold tracking-[-0.025em] text-[#183928]">
              {t.greetingTitle}
            </h1>
            <p className="mt-1.5 max-w-[280px] font-body text-[14px] leading-[1.4] font-normal text-[#2A4738] lg:text-[16px]">
              {t.greetingSub}
            </p>
            <BrushUnderline className="w-[96px] h-[10px] mt-1" />
          </div>

          <svg
            viewBox="0 0 430 56"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            preserveAspectRatio="none"
            className="absolute bottom-0 left-0 right-0 w-full h-[54px] pointer-events-none"
            aria-hidden="true"
          >
            <path
              d="M0 16C64 8 118 26 178 38C250 52 326 42 390 12C406 6 420 2 430 2V56H0V16Z"
              fill="#CEDBC4"
              fillOpacity="0.62"
            />
            <path
              d="M0 14C66 8 122 28 184 42C256 56 334 46 400 18C412 13 422 10 430 9V56H0V14Z"
              fill="#F6F7F1"
            />
          </svg>
        </div>

        {/* Form Body */}
        <div className="relative z-10 flex flex-1 flex-col gap-4 px-5 pb-6 pt-1 lg:min-w-0 lg:overflow-y-auto lg:px-8 lg:pb-8 lg:pt-8">
          {/* Tab Switcher */}
          <div className="grid grid-cols-2 p-1 rounded-full bg-white border border-primary/10 shadow-card-soft">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError('');
              }}
              className={`min-h-[40px] rounded-full font-label text-label-lg transition-all ${
                tab === 'login' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('signup');
                setError('');
              }}
              className={`min-h-[40px] rounded-full font-label text-label-lg transition-all ${
                tab === 'signup' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-[14px] bg-error-container text-on-error-container font-body text-body-md">
              {error}
            </div>
          )}

          {/* Auth Form */}
          <form onSubmit={handleSubmit} className="soft-surface-card rounded-[22px] p-4 flex flex-col gap-3">
            {tab === 'signup' && (
              <>
                <div className="flex flex-col gap-1">
                  <span className="font-label text-[12px] text-on-surface-variant">Account Role</span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRole('farmer')}
                      className={`min-h-[42px] rounded-[14px] font-label text-label-lg border transition-all ${
                        role === 'farmer'
                          ? 'bg-primary text-on-primary border-primary shadow-sm'
                          : 'bg-surface-container-low text-primary border-outline-variant'
                      }`}
                    >
                      Farmer
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole('trader')}
                      className={`min-h-[42px] rounded-[14px] font-label text-label-lg border transition-all ${
                        role === 'trader'
                          ? 'bg-primary text-on-primary border-primary shadow-sm'
                          : 'bg-surface-container-low text-primary border-outline-variant'
                      }`}
                    >
                      Trader / FPO
                    </button>
                  </div>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] text-on-surface-variant">Full Name</span>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Ramesh Yadav"
                    className="min-h-[46px] px-3.5 rounded-[14px] bg-surface-container-low border border-outline-variant focus:border-leaf focus:ring-2 focus:ring-leaf/25"
                  />
                </label>

                {role === 'trader' && (
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[12px] text-on-surface-variant">
                      FPO / Business Name
                    </span>
                    <input
                      type="text"
                      value={organizationName}
                      onChange={(e) => setOrganizationName(e.target.value)}
                      placeholder="e.g. Kanpur Kisan FPO"
                      className="min-h-[46px] px-3.5 rounded-[14px] bg-surface-container-low border border-outline-variant focus:border-leaf focus:ring-2 focus:ring-leaf/25"
                    />
                  </label>
                )}

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[12px] text-on-surface-variant">Phone</span>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98xxx"
                      className="min-h-[46px] px-3.5 rounded-[14px] bg-surface-container-low border border-outline-variant focus:border-leaf focus:ring-2 focus:ring-leaf/25"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[12px] text-on-surface-variant">District</span>
                    <input
                      type="text"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="min-h-[46px] px-3.5 rounded-[14px] bg-surface-container-low border border-outline-variant focus:border-leaf focus:ring-2 focus:ring-leaf/25"
                    />
                  </label>
                </div>
              </>
            )}

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] text-on-surface-variant">Email Address</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@krishimulya.in"
                className="min-h-[46px] px-3.5 rounded-[14px] bg-surface-container-low border border-outline-variant focus:border-leaf focus:ring-2 focus:ring-leaf/25"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] text-on-surface-variant">Password</span>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="min-h-[46px] px-3.5 rounded-[14px] bg-surface-container-low border border-outline-variant focus:border-leaf focus:ring-2 focus:ring-leaf/25"
              />
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="mt-1 w-full min-h-[50px] rounded-full bg-primary text-on-primary font-label text-label-lg shadow-pill hover:bg-primary-container disabled:opacity-60 transition"
            >
              {submitting
                ? 'Please wait…'
                : tab === 'login'
                ? 'Sign In to KrishiMulya'
                : 'Create Account'}
            </button>
          </form>

          {/* Local Demo Credentials Helper */}
          {mode === 'demo' && demoAccounts.length > 0 && (
            <div className="rounded-[18px] p-3.5 bg-sprout/65 border border-leaf/15 flex flex-col gap-2">
              <div className="flex items-center gap-1.5">
                <Icon name="info" className="text-[16px] text-warning" />
                <span className="font-label text-[12px] text-primary">
                  Local Demo Mode (tap to autofill)
                </span>
              </div>
              <div className="flex flex-col gap-1.5">
                {demoAccounts.map((a) => (
                  <button
                    key={a.role}
                    type="button"
                    onClick={() => prefillDemo(a)}
                    className="text-left px-3 py-2 rounded-[12px] bg-white/90 border border-primary/[0.08] hover:border-leaf flex items-center justify-between gap-2 transition"
                  >
                    <span className="font-label text-[12.5px] text-primary">{a.label}</span>
                    <span className="font-mono text-[11px] font-semibold text-leaf">Autofill</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Soft bottom decorative wave */}
        <div className="pointer-events-none -mt-6 h-[60px] w-full overflow-hidden opacity-75 lg:hidden">
          <BottomWaves className="w-full h-[68px]" />
        </div>
      </div>
    </div>
  );
}
