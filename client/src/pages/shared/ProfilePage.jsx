import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
    admin: 'Admin Moderation Panel',
  };

  return (
    <MobileShell>
      <div className="flex flex-col gap-4">
        {/* Identity Card */}
        <section className="bg-primary text-on-primary rounded-lg p-5 shadow-md flex items-center gap-4">
          <img
            src={user?.avatar_url || '/assets/farmer-avatar.webp'}
            alt={user?.full_name}
            className="w-16 h-16 rounded-full object-cover border-2 border-secondary-container shrink-0"
          />
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-[11px] uppercase">
              {roleLabels[user?.role] || user?.role}
            </span>
            <h1 className="font-headline text-headline-md text-on-primary mt-1 truncate">
              {user?.full_name}
            </h1>
            <p className="font-mono text-[11px] text-on-primary-container truncate">{user?.email}</p>
          </div>
        </section>

        {/* Trust Score & Backend Status */}
        <section className="grid grid-cols-2 gap-3">
          <div className="bg-surface-container-lowest rounded-lg p-3.5 border border-outline-variant/70 flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">Account Trust</span>
            <div>
              <TrustBadge score={user?.trust_score || 60} />
            </div>
          </div>

          <div className="bg-surface-container-lowest rounded-lg p-3.5 border border-outline-variant/70 flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">Backend Mode</span>
            <span className="inline-flex items-center gap-1.5 font-label text-label-lg text-on-surface">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  mode === 'supabase' ? 'bg-secondary' : 'bg-warning'
                }`}
              />
              {mode === 'supabase' ? 'Supabase Live' : 'Demo Fallback'}
            </span>
          </div>
        </section>

        {/* Edit Profile Form */}
        <form
          onSubmit={handleSave}
          className="bg-surface-container-lowest rounded-lg p-4 border border-outline-variant/70 shadow-sm flex flex-col gap-3"
        >
          <h2 className="font-title text-title-md text-on-surface">Account Details</h2>
          {msg && (
            <div className="px-3 py-2 rounded-md bg-secondary-container/40 text-on-secondary-container font-label text-label-sm">
              {msg}
            </div>
          )}
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-on-surface-variant">Full Name</span>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="min-h-[44px] px-3 rounded-md bg-surface-container-low border border-outline-variant"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-on-surface-variant">District</span>
            <input
              type="text"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="min-h-[44px] px-3 rounded-md bg-surface-container-low border border-outline-variant"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-on-surface-variant">Phone</span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="min-h-[44px] px-3 rounded-md bg-surface-container-low border border-outline-variant"
            />
          </label>
          {(user?.role === 'trader' || user?.organization_name) && (
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">
                Organization / FPO
              </span>
              <input
                type="text"
                value={org}
                onChange={(e) => setOrg(e.target.value)}
                className="min-h-[44px] px-3 rounded-md bg-surface-container-low border border-outline-variant"
              />
            </label>
          )}
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] rounded-full bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </form>

        {/* Language & Logout */}
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={toggleLanguage}
            className="min-h-[46px] px-4 rounded-full bg-surface-container-lowest border border-outline-variant font-label text-label-lg text-on-surface flex items-center justify-center gap-2"
          >
            <Icon name="translate" className="text-[18px] text-primary" />
            <span>Language: {lang === 'en' ? 'English → हिंदी' : 'हिंदी → English'}</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[46px] px-4 rounded-full bg-error-container text-on-error-container font-label text-label-lg flex items-center justify-center gap-2 hover:brightness-95 transition"
          >
            <Icon name="logout" className="text-[18px]" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </MobileShell>
  );
}
