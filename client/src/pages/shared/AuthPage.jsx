import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
  const { t, toggleLanguage } = useLanguage();
  const navigate = useNavigate();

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
    <div className="min-h-screen bg-surface-container flex items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-[430px] min-h-screen sm:min-h-0 bg-surface sm:rounded-xl sm:border sm:border-outline-variant/70 sm:shadow-lg flex flex-col justify-between p-5 gap-5">
        <div className="flex flex-col gap-5">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-md bg-primary text-on-primary flex items-center justify-center shadow-sm">
                <Icon name="eco" filled className="text-[22px]" />
              </div>
              <div>
                <h1 className="font-headline text-headline-md text-on-surface leading-none">
                  {t.brand}
                </h1>
                <p className="font-label text-label-sm text-on-surface-variant mt-0.5">
                  Verified Mandi Price Discovery
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-full bg-surface-container-lowest border border-outline-variant font-label text-label-sm text-on-surface"
            >
              <Icon name="translate" className="text-[15px] text-primary" />
              <span>{t.langBadge}</span>
            </button>
          </div>

          {/* Hero Banner */}
          <div className="bg-primary text-on-primary rounded-lg p-4 flex flex-col gap-1.5 shadow-sm">
            <span className="inline-flex items-center gap-1 self-start px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-[11px]">
              <Icon name="verified" filled className="text-[13px]" />
              <span>Official + Community Verified</span>
            </span>
            <h2 className="font-headline text-title-md mt-1">
              Find the mandi with the highest net earning
            </h2>
            <p className="font-body text-body-md text-on-primary-container">
              Compare prices after transport &amp; fees across Farmer, Trader/FPO, and Admin portals.
            </p>
          </div>

          {/* Tab Switcher */}
          <div className="grid grid-cols-2 p-1 rounded-full bg-surface-container-low border border-outline-variant">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError('');
              }}
              className={`min-h-[40px] rounded-full font-label text-label-lg transition ${
                tab === 'login' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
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
              className={`min-h-[40px] rounded-full font-label text-label-lg transition ${
                tab === 'signup' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-md bg-error-container text-on-error-container font-body text-body-md">
              {error}
            </div>
          )}

          {/* Auth Form */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            {tab === 'signup' && (
              <>
                <div className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">Account Role</span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRole('farmer')}
                      className={`min-h-[42px] rounded-md font-label text-label-lg border transition ${
                        role === 'farmer'
                          ? 'bg-primary text-on-primary border-primary'
                          : 'bg-surface-container-lowest text-on-surface border-outline-variant'
                      }`}
                    >
                      Farmer
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole('trader')}
                      className={`min-h-[42px] rounded-md font-label text-label-lg border transition ${
                        role === 'trader'
                          ? 'bg-primary text-on-primary border-primary'
                          : 'bg-surface-container-lowest text-on-surface border-outline-variant'
                      }`}
                    >
                      Trader / FPO
                    </button>
                  </div>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">Full Name</span>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Ramesh Yadav"
                    className="min-h-[46px] px-3.5 rounded-md bg-surface-container-lowest border border-outline-variant focus:border-primary focus:ring-2 focus:ring-primary/30"
                  />
                </label>

                {role === 'trader' && (
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      FPO / Business Name
                    </span>
                    <input
                      type="text"
                      value={organizationName}
                      onChange={(e) => setOrganizationName(e.target.value)}
                      placeholder="e.g. Kanpur Kisan FPO"
                      className="min-h-[46px] px-3.5 rounded-md bg-surface-container-lowest border border-outline-variant focus:border-primary focus:ring-2 focus:ring-primary/30"
                    />
                  </label>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-variant">Phone</span>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98xxx"
                      className="min-h-[46px] px-3.5 rounded-md bg-surface-container-lowest border border-outline-variant focus:border-primary focus:ring-2 focus:ring-primary/30"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-variant">District</span>
                    <input
                      type="text"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="min-h-[46px] px-3.5 rounded-md bg-surface-container-lowest border border-outline-variant focus:border-primary focus:ring-2 focus:ring-primary/30"
                    />
                  </label>
                </div>
              </>
            )}

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">Email Address</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@krishimulya.in"
                className="min-h-[46px] px-3.5 rounded-md bg-surface-container-lowest border border-outline-variant focus:border-primary focus:ring-2 focus:ring-primary/30"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">Password</span>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="min-h-[46px] px-3.5 rounded-md bg-surface-container-lowest border border-outline-variant focus:border-primary focus:ring-2 focus:ring-primary/30"
              />
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="mt-1 w-full min-h-[50px] rounded-full bg-primary text-on-primary font-label text-label-lg shadow-sm hover:bg-primary-container disabled:opacity-60 transition"
            >
              {submitting
                ? 'Please wait…'
                : tab === 'login'
                ? 'Sign In to KrishiMulya'
                : 'Create Account'}
            </button>
          </form>
        </div>

        {/* Local Demo Credentials Helper (hidden when live Supabase is connected) */}
        {mode === 'demo' && demoAccounts.length > 0 && (
          <div className="bg-surface-container-low rounded-lg p-3.5 border border-outline-variant/80 flex flex-col gap-2">
            <div className="flex items-center gap-1.5">
              <Icon name="info" className="text-[16px] text-warning" />
              <span className="font-label text-label-sm text-on-surface">
                Local Demo Fallback Mode (Supabase keys not set yet)
              </span>
            </div>
            <p className="font-body text-[12px] text-on-surface-variant">
              Tap a seeded role below to autofill login credentials, then click Sign In:
            </p>
            <div className="flex flex-col gap-1.5">
              {demoAccounts.map((a) => (
                <button
                  key={a.role}
                  type="button"
                  onClick={() => prefillDemo(a)}
                  className="text-left px-3 py-2 rounded-md bg-surface-container-lowest border border-outline-variant hover:border-primary flex items-center justify-between gap-2 transition"
                >
                  <span className="font-label text-label-sm text-on-surface">{a.label}</span>
                  <span className="font-mono text-[11px] text-primary">Autofill</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
