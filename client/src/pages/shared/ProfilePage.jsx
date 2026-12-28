import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { TrustBadge } from '../../components/ui/TrustBadge';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

function Field({ label, value, onChange, type = 'text', placeholder = '' }) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="font-label text-[12px] text-on-surface-variant">{label}</span>
      <input
        type={type}
        value={value ?? ''}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-[42px] w-full rounded-[12px] border border-outline-variant bg-surface-container-low px-3.5 text-[13px] text-primary outline-none focus:border-leaf focus:ring-2 focus:ring-leaf/20"
      />
    </label>
  );
}

function Toggle({ label, checked, onChange }) {
  return (
    <label className="flex min-h-[40px] items-center justify-between gap-3 text-[12.5px] text-primary">
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? 'bg-leaf' : 'bg-outline-variant'}`}
      >
        <span className={`absolute top-[3px] h-[18px] w-[18px] rounded-full bg-white shadow transition ${checked ? 'left-[25px]' : 'left-[3px]'}`} />
      </button>
    </label>
  );
}

export function ProfilePage() {
  const { user, traderProfile, updateProfile, logout } = useAuth();
  const { lang, toggleLanguage } = useLanguage();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [publicCard, setPublicCard] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '' });

  const [form, setForm] = useState({
    fullName: user?.full_name || '',
    district: user?.district || '',
    phone: user?.phone || '',
    organizationName: user?.organization_name || '',
    registeredBusinessName: user?.registered_business_name || '',
    shopOwnerName: user?.shop_owner_name || '',
    shopPhone: user?.shop_phone || '',
    shopAddress: user?.shop_address || '',
    mandiLicenseNumber: user?.mandi_license_number || '',
    mandiLicenseExpiry: user?.mandi_license_expiry || '',
    mandiLicenseVerified: Boolean(user?.mandi_license_verified),
    gstin: user?.gstin || '',
    gstVerified: Boolean(user?.gst_verified),
    weighbridgeName: user?.weighbridge_name || '',
    operatingHours: user?.operating_hours || '',
    acceptingLotsAfter: user?.accepting_lots_after || '',
    moistureTestingAvailable: Boolean(user?.moisture_testing_available),
    bankAccountName: user?.bank_account_name || '',
    bankAccountNumber: user?.bank_account_number || '',
    bankIfsc: user?.bank_ifsc || '',
    bankName: user?.bank_name || '',
    upiId: user?.upi_id || '',
    paymentImmediateCash: Boolean(user?.payment_immediate_cash),
    paymentUpi: Boolean(user?.payment_upi),
    paymentRtgsNeft: Boolean(user?.payment_rtgs_neft),
    smsAlerts: user?.sms_alerts !== false,
    whatsappAlerts: user?.whatsapp_alerts !== false,
    autoAcceptInquiries: Boolean(user?.auto_accept_inquiries),
  });

  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMsg('');
    try {
      await updateProfile({ ...form, language: lang });
      setMsg('Profile updated.');
    } catch (error) {
      setMsg(error.message);
    } finally {
      setSaving(false);
    }
  };

  const handlePassword = async (event) => {
    event.preventDefault();
    setMsg('');
    try {
      await apiRequest('/api/me/password', { method: 'PATCH', body: passwordForm });
      setPasswordForm({ currentPassword: '', newPassword: '' });
      setPasswordOpen(false);
      setMsg('Password changed successfully.');
    } catch (error) {
      setMsg(error.message);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  if (user?.role !== 'trader') {
    return (
      <MobileShell wide>
        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
          <section className="glass-price-card flex items-center gap-4 rounded-[24px] p-5">
            <img src={user?.avatar_url} alt={user?.full_name} className="h-16 w-16 rounded-full border-2 border-white object-cover shadow-pill" />
            <div className="min-w-0">
              <h1 className="font-headline text-headline-md text-primary">{user?.full_name}</h1>
              <p className="text-[12px] text-on-surface-variant">{user?.email || user?.phone || '—'}</p>
            </div>
          </section>
          <section className="soft-surface-card rounded-[22px] p-5">
            <TrustBadge score={user?.trust_score || 60} />
            <button type="button" onClick={toggleLanguage} className="mt-4 min-h-[44px] w-full rounded-full border border-outline-variant text-primary">Language: {lang === 'en' ? 'English' : 'Hindi'}</button>
            <button type="button" onClick={handleLogout} className="mt-2 min-h-[44px] w-full rounded-full bg-error-container text-on-error-container">Sign Out</button>
          </section>
        </div>
      </MobileShell>
    );
  }

  const commodities = traderProfile?.commodities || [];
  const verificationItems = [
    ['verified_user', Boolean(form.mandiLicenseVerified), 'Mandi License'],
    ['monitoring', Boolean(form.gstVerified), 'GSTIN Verified'],
    ['payments', Boolean(form.paymentImmediateCash), 'Same-Day Payment'],
    ['receipt', Boolean(form.paymentUpi), 'UPI Enabled'],
  ];

  return (
    <MobileShell wide>
      <div className="mx-auto flex w-full max-w-[1504px] flex-col gap-4 pb-4 lg:gap-5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="mb-1 flex items-center gap-2 text-[12px] text-leaf">
              <Icon name="verified_user" filled className="text-[14px]" />
              Trader Dashboard / Shop Profile
            </div>
            <h1 className="font-headline text-[25px] leading-tight text-primary">Shop Profile &amp; Business Settings</h1>
            <p className="mt-1 text-[12.5px] text-on-surface-variant">Manage mandi license, shop details, verified buyer status, operating hours, and payment preferences.</p>
          </div>
          <div className="hidden items-center gap-2 sm:flex">
            <button type="button" onClick={() => setPublicCard(true)} className="min-h-[38px] rounded-full border border-outline-variant bg-white px-4 text-[12px] font-semibold text-primary">View Public Shop Card</button>
            <button type="button" onClick={handleSave} disabled={saving} className="min-h-[38px] rounded-full bg-primary px-4 text-[12px] font-semibold text-on-primary disabled:opacity-60">{saving ? 'Saving...' : 'Save Changes'}</button>
          </div>
        </div>

        <form onSubmit={handleSave}>
          {msg && <div className="mb-3 rounded-[12px] bg-sprout px-3 py-2 text-[12px] text-primary">{msg}</div>}

          <section className="glass-price-card flex flex-col gap-4 rounded-[20px] p-4 sm:flex-row sm:items-center sm:p-5">
            <img src={user?.avatar_url} alt={form.fullName} className="h-[82px] w-[82px] rounded-full border-[3px] border-white object-cover shadow-pill" />
            <div className="min-w-0 flex-1">
              <h2 className="font-headline text-[21px] text-primary">{form.registeredBusinessName || form.organizationName || form.fullName}</h2>
              <p className="mt-1 text-[12px] text-on-surface-variant">{form.shopAddress || 'Shop address not set'}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {form.mandiLicenseVerified && <span className="inline-flex items-center gap-1 rounded-full bg-sprout px-2 py-1 text-[11px] text-primary"><Icon name="verified" filled className="text-[13px] text-leaf" /> Verified Mandi Buyer</span>}
                {traderProfile?.rating > 0 && <span className="rounded-full bg-warning-container px-2 py-1 text-[11px] text-primary">★ {traderProfile.rating.toFixed(1)} ({traderProfile.reviewCount} Reviews)</span>}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:w-[440px]">
              <div className="rounded-[12px] bg-white/70 px-3 py-3 text-center"><Icon name="star" filled className="text-warning" /><b className="block text-[16px] text-primary">{traderProfile?.rating ? `${traderProfile.rating.toFixed(1)} / 5` : '—'}</b><span className="text-[10px] text-on-surface-variant">{traderProfile?.reviewCount || 0} reviews</span></div>
              <div className="rounded-[12px] bg-white/70 px-3 py-3 text-center"><Icon name="inventory_2" className="text-leaf" /><b className="block text-[16px] text-primary">{traderProfile?.monthlyQuantityQ ? `${traderProfile.monthlyQuantityQ.toLocaleString('en-IN')} q` : '—'}</b><span className="text-[10px] text-on-surface-variant">This month</span></div>
              <div className="rounded-[12px] bg-white/70 px-3 py-3 text-center"><Icon name="group" className="text-leaf" /><b className="block text-[16px] text-primary">{traderProfile?.farmersServed || 0}</b><span className="text-[10px] text-on-surface-variant">Farmers served</span></div>
            </div>
          </section>

          <div className="mt-5 grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
            <div className="flex flex-col gap-4">
              <section className="soft-surface-card rounded-[18px] p-4 lg:p-5">
                <h3 className="mb-4 flex items-center gap-2 font-headline text-[15px] text-primary"><Icon name="store" filled className="text-leaf" /> Shop &amp; Mandi License Information</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Mandi License Number" value={form.mandiLicenseNumber} onChange={(v) => setField('mandiLicenseNumber', v)} />
                  <Field label="License Expiry" value={form.mandiLicenseExpiry} onChange={(v) => setField('mandiLicenseExpiry', v)} type="date" />
                  <Field label="Registered Business Name" value={form.registeredBusinessName} onChange={(v) => setField('registeredBusinessName', v)} />
                  <Field label="GSTIN / Tax ID" value={form.gstin} onChange={(v) => setField('gstin', v)} />
                  <Field label="Shop Owner / Proprietor" value={form.shopOwnerName} onChange={(v) => setField('shopOwnerName', v)} />
                  <Field label="Contact Phone" value={form.shopPhone} onChange={(v) => setField('shopPhone', v)} type="tel" />
                  <div className="sm:col-span-2"><Field label="Shop Address" value={form.shopAddress} onChange={(v) => setField('shopAddress', v)} /></div>
                </div>
                <div className="mt-4">
                  <span className="font-label text-[12px] text-on-surface-variant">Primary Commodities Purchased</span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {commodities.length ? commodities.map((crop) => <span key={crop} className="rounded-full border border-outline-variant px-3 py-1.5 text-[12px] text-primary">{crop}</span>) : <span className="text-[12px] text-on-surface-variant">No active commodity offers</span>}
                  </div>
                </div>
              </section>

              <section className="soft-surface-card rounded-[18px] p-4 lg:p-5">
                <h3 className="mb-4 flex items-center gap-2 font-headline text-[15px] text-primary"><Icon name="balance" className="text-leaf" /> Mandi Operating &amp; Weighment Details</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Weighbridge / Kanta" value={form.weighbridgeName} onChange={(v) => setField('weighbridgeName', v)} />
                  <Field label="Operating Hours" value={form.operatingHours} onChange={(v) => setField('operatingHours', v)} />
                  <Field label="Accepting Lots After" value={form.acceptingLotsAfter} onChange={(v) => setField('acceptingLotsAfter', v)} />
                </div>
                <div className="mt-3"><Toggle label="Provide moisture-testing service" checked={form.moistureTestingAvailable} onChange={(v) => setField('moistureTestingAvailable', v)} /></div>
              </section>
            </div>

            <div className="flex flex-col gap-4">
              <section className="soft-surface-card rounded-[18px] p-4 lg:p-5">
                <h3 className="mb-4 flex items-center gap-2 font-headline text-[15px] text-primary"><Icon name="account_balance" className="text-leaf" /> Bank Account &amp; Payment Methods</h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                  <Field label="Bank Name" value={form.bankName} onChange={(v) => setField('bankName', v)} />
                  <Field label="Account Holder Name" value={form.bankAccountName} onChange={(v) => setField('bankAccountName', v)} />
                  <Field label="Account Number" value={form.bankAccountNumber} onChange={(v) => setField('bankAccountNumber', v)} />
                  <Field label="IFSC" value={form.bankIfsc} onChange={(v) => setField('bankIfsc', v)} />
                  <Field label="UPI ID" value={form.upiId} onChange={(v) => setField('upiId', v)} />
                </div>
                <div className="mt-4 border-t border-outline-variant/30 pt-3">
                  <Toggle label="Immediate Cash" checked={form.paymentImmediateCash} onChange={(v) => setField('paymentImmediateCash', v)} />
                  <Toggle label="UPI" checked={form.paymentUpi} onChange={(v) => setField('paymentUpi', v)} />
                  <Toggle label="RTGS / NEFT" checked={form.paymentRtgsNeft} onChange={(v) => setField('paymentRtgsNeft', v)} />
                </div>
              </section>

              <section className="soft-surface-card rounded-[18px] p-4 lg:p-5">
                <h3 className="mb-3 font-headline text-[15px] text-primary">Trader Trust &amp; Compliance</h3>
                <div className="grid grid-cols-2 gap-2">
                  {verificationItems.map(([icon, active, label]) => (
                    <span key={label} className={`flex items-center gap-1.5 rounded-full px-2 py-2 text-[10.5px] ${active ? 'bg-sprout text-primary' : 'bg-surface-container-low text-on-surface-variant'}`}>
                      <Icon name={icon} filled={active} className={active ? 'text-leaf' : ''} /> {label}
                    </span>
                  ))}
                </div>
              </section>

              <section className="soft-surface-card rounded-[18px] p-4 lg:p-5">
                <h3 className="mb-3 font-headline text-[15px] text-primary">Account Settings &amp; Security</h3>
                <div className="flex items-center justify-between text-[12px] text-primary">
                  <span>Language</span>
                  <button type="button" onClick={toggleLanguage} className="rounded-full bg-sprout px-3 py-1.5">{lang === 'en' ? 'English' : 'Hindi'}</button>
                </div>
                <Toggle label="SMS alerts for farmer inquiries" checked={form.smsAlerts} onChange={(v) => setField('smsAlerts', v)} />
                <Toggle label="WhatsApp/broadcast alerts" checked={form.whatsappAlerts} onChange={(v) => setField('whatsappAlerts', v)} />
                <Toggle label="Auto-accept suitable inquiries" checked={form.autoAcceptInquiries} onChange={(v) => setField('autoAcceptInquiries', v)} />
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setPasswordOpen(true)} className="min-h-[40px] rounded-full border border-error/30 text-[12px] text-error">Change PIN / Password</button>
                  <button type="button" onClick={handleLogout} className="min-h-[40px] rounded-full border border-error/30 text-[12px] text-error">Log Out</button>
                </div>
              </section>
            </div>
          </div>

          <button type="submit" disabled={saving} className="mt-4 min-h-[46px] w-full rounded-full bg-primary text-[13px] font-semibold text-on-primary sm:hidden">{saving ? 'Saving...' : 'Save Changes'}</button>
        </form>

        {passwordOpen && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#183928]/35 p-4" role="dialog" aria-modal="true">
            <form onSubmit={handlePassword} className="w-full max-w-[420px] rounded-[20px] bg-white p-5 shadow-xl">
              <h3 className="font-headline text-[18px] text-primary">Change Password</h3>
              <div className="mt-4 flex flex-col gap-3">
                <Field label="Current Password" value={passwordForm.currentPassword} onChange={(v) => setPasswordForm((c) => ({ ...c, currentPassword: v }))} type="password" />
                <Field label="New Password" value={passwordForm.newPassword} onChange={(v) => setPasswordForm((c) => ({ ...c, newPassword: v }))} type="password" />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setPasswordOpen(false)} className="min-h-[42px] rounded-full border border-outline-variant text-primary">Cancel</button>
                <button type="submit" className="min-h-[42px] rounded-full bg-primary text-on-primary">Change Password</button>
              </div>
            </form>
          </div>
        )}

        {publicCard && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#183928]/35 p-4" role="dialog" aria-modal="true" onClick={() => setPublicCard(false)}>
            <section className="w-full max-w-[520px] rounded-[20px] bg-white p-5 shadow-xl" onClick={(event) => event.stopPropagation()}>
              <div className="flex items-start gap-4">
                <img src={user?.avatar_url} alt={form.fullName} className="h-20 w-20 rounded-full object-cover" />
                <div className="min-w-0 flex-1"><h2 className="font-headline text-[20px] text-primary">{form.registeredBusinessName || form.organizationName}</h2><p className="text-[12px] text-on-surface-variant">{form.shopAddress}</p></div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                <div className="rounded-[12px] bg-sprout p-3 text-center"><b className="block text-primary">{traderProfile?.rating ? `${traderProfile.rating.toFixed(1)} / 5` : '—'}</b><span className="text-[10px]">{traderProfile?.reviewCount || 0} reviews</span></div>
                <div className="rounded-[12px] bg-sprout p-3 text-center"><b className="block text-primary">{traderProfile?.monthlyQuantityQ || 0} q</b><span className="text-[10px]">this month</span></div>
                <div className="rounded-[12px] bg-sprout p-3 text-center"><b className="block text-primary">{traderProfile?.farmersServed || 0}</b><span className="text-[10px]">farmers</span></div>
              </div>
              <button type="button" onClick={() => setPublicCard(false)} className="mt-4 min-h-[42px] w-full rounded-full border border-outline-variant text-primary">Close</button>
            </section>
          </div>
        )}
      </div>
    </MobileShell>
  );
}
