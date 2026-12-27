import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { TrustBadge } from '../../components/ui/TrustBadge';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export function ProfilePage() {
  const { user, mode, updateProfile, logout } = useAuth();
  const { lang, toggleLanguage } = useLanguage();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [district, setDistrict] = useState(user?.district || 'Kanpur Dehat, UP');
  const [phone, setPhone] = useState(user?.phone || '');
  const [org, setOrg] = useState(user?.organization_name || '');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    try {
      await updateProfile({
        fullName,
        district,
        phone,
        organizationName: org,
        language: lang,
      });
      setMsg('Profile updated.');
    } catch (err) {
      setMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const roleLabels = {
    farmer: 'Farmer Panel',
    trader: 'Trader / FPO Panel',
    verifier: 'Community Verifier Panel',
    admin: 'System Admin Governance Desk',
  };

  return (
    <MobileShell wide>
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
        {/* Identity Card */}
        <section className="glass-price-card flex items-center gap-4 rounded-[24px] p-5 lg:col-start-1 lg:row-start-1">
          <img
            src={
              user?.avatar_url ||
              'https://res.cloudinary.com/u9srh0kb/image/upload/v1798306490/krishimulya/avatars/default-farmer.webp'
            }
            alt={user?.full_name}
            className="w-16 h-16 rounded-full object-cover border-2 border-white shadow-pill shrink-0"
          />
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-sprout border border-leaf/20 text-primary font-label text-[10.5px] font-medium uppercase tracking-wide">
              {roleLabels[user?.role] || user?.role}
            </span>
            <h1 className="font-headline text-headline-md text-primary mt-1 truncate">
              {user?.full_name}
            </h1>
            <p className="font-mono text-[11px] text-on-surface-variant truncate">
              {user?.email || user?.phone || '—'}
            </p>
          </div>
        </section>

        {/* Trust Score & Backend Status */}
        <section className="grid grid-cols-2 gap-3 lg:col-start-1 lg:row-start-2">
          <div className="soft-surface-card rounded-[20px] p-4 flex flex-col gap-2">
            <span className="font-label text-[12px] text-on-surface-variant">Account Trust</span>
            <div>
              <TrustBadge score={user?.trust_score || 60} />
            </div>
          </div>

          <div className="soft-surface-card rounded-[20px] p-4 flex flex-col gap-2">
            <span className="font-label text-[12px] text-on-surface-variant">Backend Mode</span>
            <span className="inline-flex items-center gap-1.5 font-headline text-[14px] font-medium text-primary">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  mode === 'postgres' || mode === 'supabase' ? 'bg-leaf' : 'bg-warning'
                }`}
              />
              {mode === 'postgres' || mode === 'supabase' ? 'PostgreSQL Live' : 'Demo Fallback'}
            </span>
          </div>
        </section>

        {/* Edit Profile Form */}
        <form onSubmit={handleSave} className="soft-surface-card flex flex-col gap-3 rounded-[22px] p-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:p-6">
          <h2 className="font-headline text-title-md text-primary">Account Details</h2>
          {msg && (
            <div className="px-3 py-2 rounded-[12px] bg-sprout text-on-secondary-container font-label text-label-sm">
              {msg}
            </div>
          )}
          <label className="flex flex-col gap-1">
            <span className="font-label text-[12px] text-on-surface-variant">Full Name</span>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="min-h-[44px] px-3.5 rounded-[14px] bg-surface-container-low border border-outline-variant focus:border-leaf focus:ring-2 focus:ring-leaf/25"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-[12px] text-on-surface-variant">District</span>
            <input
              type="text"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="min-h-[44px] px-3.5 rounded-[14px] bg-surface-container-low border border-outline-variant focus:border-leaf focus:ring-2 focus:ring-leaf/25"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-[12px] text-on-surface-variant">Phone</span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="min-h-[44px] px-3.5 rounded-[14px] bg-surface-container-low border border-outline-variant focus:border-leaf focus:ring-2 focus:ring-leaf/25"
            />
          </label>
          {(user?.role === 'trader' || user?.organization_name) && (
            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] text-on-surface-variant">
                Organization / FPO
              </span>
              <input
                type="text"
                value={org}
                onChange={(e) => setOrg(e.target.value)}
                className="min-h-[44px] px-3.5 rounded-[14px] bg-surface-container-low border border-outline-variant focus:border-leaf focus:ring-2 focus:ring-leaf/25"
              />
            </label>
          )}
          <button
            type="submit"
            disabled={saving}
            className="mt-1 min-h-[46px] rounded-full bg-primary text-on-primary font-label text-label-lg shadow-pill hover:bg-primary-container disabled:opacity-60 transition"
          >
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </form>

        {/* Language, Validator Shortcut & Logout */}
        <div className="flex flex-col gap-2.5 lg:col-start-1 lg:row-start-3">
          {(user?.role === 'verifier' ||
            ((user?.role === 'farmer' || user?.role === 'trader') && Number(user?.trust_score || 0) >= 80)) && (
            <Link
              to="/verifier"
              className="min-h-[48px] px-4 rounded-full bg-sprout border border-leaf/25 font-label text-label-lg text-primary flex items-center justify-center gap-2 hover:brightness-95 transition"
            >
              <Icon name="verified_user" filled className="text-[18px] text-leaf" />
              <span>Open Community Verifier Queue</span>
            </Link>
          )}
          <button
            type="button"
            onClick={toggleLanguage}
            className="soft-surface-card min-h-[48px] px-4 rounded-full font-label text-label-lg text-primary flex items-center justify-center gap-2 hover:bg-sprout/40 transition"
          >
            <Icon name="translate" className="text-[18px] text-leaf" />
            <span>Language: {lang === 'en' ? 'English → हिंदी' : 'हिंदी → English'}</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[48px] px-4 rounded-full bg-error-container text-on-error-container border border-error/15 font-label text-label-lg flex items-center justify-center gap-2 hover:brightness-95 transition"
          >
            <Icon name="logout" className="text-[18px]" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </MobileShell>
  );
}
