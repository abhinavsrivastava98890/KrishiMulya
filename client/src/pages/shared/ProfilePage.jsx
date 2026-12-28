import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

function Field({
  label,
  value,
  onChange,
  type = 'text',
  placeholder = '',
  readOnly = false,
  compact = false,
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="font-label text-[11.5px] font-medium text-on-surface-variant">{label}</span>
      <input
        type={type}
        value={value ?? ''}
        placeholder={placeholder}
        readOnly={readOnly}
        onChange={(event) => onChange?.(event.target.value)}
        className={`${compact ? 'min-h-[34px]' : 'min-h-[42px]'} w-full rounded-[10px] border px-3 text-[12.5px] text-primary outline-none ${
          readOnly
            ? 'border-outline-variant/70 bg-surface-container-low/70'
            : 'border-outline-variant bg-surface-container-low focus:border-leaf focus:ring-2 focus:ring-leaf/20'
        }`}
      />
    </label>
  );
}

function Toggle({ label, checked, onChange, compact = false }) {
  return (
    <div className={`flex items-center justify-between gap-3 text-[12px] text-primary ${compact ? 'min-h-[32px]' : 'min-h-[40px]'}`}>
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={Boolean(checked)}
        onClick={() => onChange(!checked)}
        className={`relative h-[23px] w-[43px] shrink-0 rounded-full transition ${
          checked ? 'bg-leaf' : 'bg-outline-variant'
        }`}
      >
        <span
          className={`absolute top-[3px] h-[17px] w-[17px] rounded-full bg-white shadow-[0_1px_4px_rgba(24,57,40,0.25)] transition ${
            checked ? 'left-[23px]' : 'left-[3px]'
          }`}
        />
      </button>
    </div>
  );
}

function VerificationChip({ icon, label, active }) {
  return (
    <span
      className={`flex min-h-[25px] items-center gap-1 rounded-full px-2 py-1 text-[10.5px] ${
        active
          ? 'bg-[#ECF3E7] text-primary'
          : 'border border-outline-variant/60 bg-surface-container-low text-on-surface-variant'
      }`}
    >
      <Icon name={icon} filled={active} className={`text-[14px] ${active ? 'text-leaf' : ''}`} />
      {label}
    </span>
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
  const [payoutOpen, setPayoutOpen] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '' });
  const [form, setForm] = useState(null);

  useEffect(() => {
    if (!user) return;
    setForm({
      fullName: user.full_name || '',
      phone: user.phone || '',
      organizationName: user.organization_name || '',
      registeredBusinessName: user.registered_business_name || '',
      shopOwnerName: user.shop_owner_name || '',
      shopPhone: user.shop_phone || '',
      shopAddress: user.shop_address || '',
      mandiLicenseNumber: user.mandi_license_number || '',
      mandiLicenseExpiry: user.mandi_license_expiry || '',
      mandiLicenseVerified: Boolean(user.mandi_license_verified),
      gstin: user.gstin || '',
      gstVerified: Boolean(user.gst_verified),
      weighbridgeName: user.weighbridge_name || '',
      operatingHours: user.operating_hours || '',
      acceptingLotsAfter: user.accepting_lots_after || '',
      moistureTestingAvailable: Boolean(user.moisture_testing_available),
      bankAccountName: user.bank_account_name || '',
      bankAccountNumber: user.bank_account_number || '',
      bankIfsc: user.bank_ifsc || '',
      bankName: user.bank_name || '',
      upiId: user.upi_id || '',
      paymentImmediateCash: Boolean(user.payment_immediate_cash),
      paymentUpi: Boolean(user.payment_upi),
      paymentRtgsNeft: Boolean(user.payment_rtgs_neft),
      smsAlerts: user.sms_alerts !== false,
      whatsappAlerts: user.whatsapp_alerts !== false,
      autoAcceptInquiries: Boolean(user.auto_accept_inquiries),
    });
  }, [user]);

  if (!user || !form) {
    return (
      <MobileShell wide>
        <div className="rounded-[20px] bg-white p-6 text-[13px] text-on-surface-variant">Loading profile...</div>
      </MobileShell>
    );
  }

  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMsg('');
    try {
      await updateProfile({
        ...form,
        mandiLicenseExpiry: String(form.mandiLicenseExpiry || '').slice(0, 10),
        language: lang,
      });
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
      setPasswordOpen(false);
      setPasswordForm({ currentPassword: '', newPassword: '' });
      setMsg('Password changed successfully.');
    } catch (error) {
      setMsg(error.message);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  if (user.role !== 'trader') {
    return (
      <MobileShell wide>
        <section className="soft-surface-card rounded-[22px] p-5">
          <h1 className="font-headline text-headline-md text-primary">{form.fullName}</h1>
          <p className="mt-1 text-[12px] text-on-surface-variant">{form.phone || user.email || '—'}</p>
          <button type="button" onClick={toggleLanguage} className="mt-4 min-h-[44px] w-full rounded-full border border-outline-variant">
            Language: {lang === 'en' ? 'English' : 'हिंदी'}
          </button>
          <button type="button" onClick={handleLogout} className="mt-2 min-h-[44px] w-full rounded-full bg-error-container text-on-error-container">
            Sign Out
          </button>
        </section>
      </MobileShell>
    );
  }

  const displayName =
    form.registeredBusinessName || form.organizationName || form.fullName || 'Business name';
  const commodities = traderProfile?.commodities || [];
  const rating = Number(traderProfile?.rating || 0);
  const reviewCount = Number(traderProfile?.reviewCount || 0);
  const monthlyQuantity = Number(traderProfile?.monthlyQuantityQ || 0);
  const farmersServed = Number(traderProfile?.farmersServed || 0);
  const trustScore = Number(user.trust_score || 0);

  return (
    <MobileShell wide>
      <div className="mx-auto w-full max-w-[1504px] pb-3">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="mb-1 flex items-center gap-1.5 text-[11.5px] font-medium text-leaf">
              <Icon name="verified_user" filled className="text-[13px]" />
              Trader Dashboard / Shop Profile
            </div>
            <h1 className="font-headline text-[24px] leading-tight text-primary">
              Shop Profile &amp; Business Settings
            </h1>
            <p className="mt-1 max-w-[760px] text-[12px] text-on-surface-variant">
              Manage mandi license, shop details, verified buyer status, operating hours, and payment preferences.
            </p>
          </div>
          <div className="hidden shrink-0 items-center gap-2 sm:flex">
            <button
              type="button"
              onClick={() => setPublicCard(true)}
              className="min-h-[38px] rounded-full border border-outline-variant bg-white px-4 text-[12px] font-semibold text-primary"
            >
              View Public Shop Card
            </button>
            <button
              type="submit"
              form="trader-profile-form"
              disabled={saving}
              className="min-h-[38px] rounded-full bg-primary px-4 text-[12px] font-semibold text-on-primary disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>

        <form id="trader-profile-form" onSubmit={handleSave}>
          {msg && (
            <div className="mb-3 rounded-[12px] bg-sprout px-3 py-2 text-[12px] text-primary">{msg}</div>
          )}

          <section className="glass-price-card flex min-h-[128px] flex-col gap-4 rounded-[18px] border border-white/80 p-4 sm:flex-row sm:items-center sm:px-5">
            <div className="flex min-w-0 flex-1 items-center gap-4">
              <img
                src={user.avatar_url}
                alt={displayName}
                className="h-[82px] w-[82px] shrink-0 rounded-full border-[3px] border-white object-cover shadow-[0_8px_20px_rgba(24,57,40,0.16)]"
              />
              <div className="min-w-0">
                <h2 className="truncate font-headline text-[21px] text-primary">{displayName}</h2>
                <p className="mt-1 truncate text-[11.5px] text-on-surface-variant">
                  {form.shopAddress || 'Shop address not set'}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {form.mandiLicenseVerified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sprout px-2 py-1 text-[10.5px] text-primary">
                      <Icon name="verified" filled className="text-[13px] text-leaf" />
                      Verified Mandi Buyer
                    </span>
                  )}
                  {reviewCount > 0 && (
                    <span className="rounded-full bg-warning-container px-2 py-1 text-[10.5px] text-primary">
                      ★ {rating.toFixed(1)} Rating ({reviewCount} Farmer Reviews)
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid w-full grid-cols-3 gap-2 sm:w-[440px]">
              <div className="rounded-[10px] bg-white/75 px-2 py-3 text-center">
                <Icon name="star" filled className="text-[16px] text-warning" />
                <b className="block text-[15px] text-primary">{trustScore ? `${trustScore} / 100` : '—'}</b>
                <span className="block text-[9.5px] text-on-surface-variant">Trader Trust</span>
              </div>
              <div className="rounded-[10px] bg-white/75 px-2 py-3 text-center">
                <Icon name="inventory_2" className="text-[16px] text-leaf" />
                <b className="block text-[15px] text-primary">{monthlyQuantity ? `${monthlyQuantity.toLocaleString('en-IN')} q` : '—'}</b>
                <span className="block text-[9.5px] text-on-surface-variant">This Month</span>
              </div>
              <div className="rounded-[10px] bg-white/75 px-2 py-3 text-center">
                <Icon name="group" className="text-[16px] text-leaf" />
                <b className="block text-[15px] text-primary">{farmersServed || '—'}</b>
                <span className="block text-[9.5px] text-on-surface-variant">Farmers Served</span>
              </div>
            </div>
          </section>

          <div className="mt-4 grid gap-4 md:grid-cols-[1.55fr_1fr]">
            <div className="min-w-0 space-y-4 md:flex md:flex-col md:space-y-0">
              <section className="soft-surface-card rounded-[16px] p-4 lg:p-5">
                <h3 className="mb-4 flex items-center gap-2 font-headline text-[15px] text-primary">
                  <Icon name="store" filled className="text-[17px] text-leaf" />
                  Shop &amp; Mandi License Information
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Mandi License Number" value={form.mandiLicenseNumber} onChange={(v) => setField('mandiLicenseNumber', v)} />
                  <Field
                    label="License Expiry"
                    type="date"
                    value={String(form.mandiLicenseExpiry || '').slice(0, 10)}
                    onChange={(v) => setField('mandiLicenseExpiry', v)}
                  />
                  <Field label="Registered Business Name" value={form.registeredBusinessName} onChange={(v) => setField('registeredBusinessName', v)} />
                  <Field label="GSTIN / Tax ID" value={form.gstin} onChange={(v) => setField('gstin', v)} />
                  <Field label="Shop Owner / Proprietor" value={form.shopOwnerName} onChange={(v) => setField('shopOwnerName', v)} />
                  <Field label="Contact Phone" value={form.shopPhone} onChange={(v) => setField('shopPhone', v)} type="tel" />
                  <div className="sm:col-span-2">
                    <Field label="Shop Address" value={form.shopAddress} onChange={(v) => setField('shopAddress', v)} />
                  </div>
                </div>
                <div className="mt-3">
                  <span className="font-label text-[11.5px] text-on-surface-variant">Primary Commodities Purchased</span>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {commodities.length ? (
                      commodities.map((crop) => (
                        <span key={crop} className="inline-flex items-center gap-1 rounded-full border border-outline-variant/80 bg-white px-2.5 py-1.5 text-[11px] text-primary">
                          {crop}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-on-surface-variant">No active commodity offers</span>
                    )}
                    <button
                      type="button"
                      onClick={() => navigate('/trader/new')}
                      className="inline-flex items-center gap-1 rounded-full border border-outline-variant/80 px-2.5 py-1.5 text-[11px] text-primary"
                    >
                      <Icon name="add" className="text-[14px]" /> Add Commodity
                    </button>
                  </div>
                </div>
              </section>

              <section className="soft-surface-card rounded-[16px] p-4 md:mt-4 md:flex-1 md:p-4">
                <h3 className="mb-3 flex items-center gap-2 font-headline text-[15px] text-primary">
                  <Icon name="scale" className="text-[17px] text-leaf" />
                  Mandi Operating &amp; Weighment Details
                </h3>
                <div className="grid gap-x-3 gap-y-2 sm:grid-cols-2">
                  <Field compact label="Weighbridge / Kanta Details" value={form.weighbridgeName} onChange={(v) => setField('weighbridgeName', v)} />
                  <Field compact label="Operating Hours" value={form.operatingHours} onChange={(v) => setField('operatingHours', v)} />
                  <Field compact label="Accepting lots after" value={form.acceptingLotsAfter} onChange={(v) => setField('acceptingLotsAfter', v)} />
                </div>
                <Toggle
                  compact
                  label="Provide moisture-testing service on-spot"
                  checked={form.moistureTestingAvailable}
                  onChange={(v) => setField('moistureTestingAvailable', v)}
                />
              </section>
            </div>

            <div className="min-w-0 space-y-4 md:flex md:flex-col">
              <section className="soft-surface-card rounded-[16px] p-4 lg:p-5">
                <h3 className="mb-2 flex items-center gap-2 font-headline text-[14px] text-primary">
                  <Icon name="account_balance" className="text-[17px] text-leaf" />
                  Bank Account &amp; Payment Methods (For Farmers)
                </h3>
                <p className="mb-2 text-[10.5px] text-on-surface-variant">Payment methods configured for instant settlement</p>
                <div className="border-t border-outline-variant/40 pt-2">
                  <Toggle compact label="Immediate Cash" checked={form.paymentImmediateCash} onChange={(v) => setField('paymentImmediateCash', v)} />
                  <Toggle compact label="UPI / Immediate Bank Transfer" checked={form.paymentUpi} onChange={(v) => setField('paymentUpi', v)} />
                  <Toggle compact label="RTGS / NEFT" checked={form.paymentRtgsNeft} onChange={(v) => setField('paymentRtgsNeft', v)} />
                </div>
                <button
                  type="button"
                  onClick={() => setPayoutOpen(true)}
                  className="mt-2 min-h-[32px] w-full rounded-full border border-outline-variant/80 text-[11.5px] font-medium text-primary"
                >
                  Manage Payout Methods
                </button>
              </section>

              <section className="soft-surface-card rounded-[16px] p-4 lg:p-5">
                <h3 className="mb-2 font-headline text-[14px] text-primary">Trader Trust &amp; Quality Compliance</h3>
                <div className="mb-2 flex items-center gap-3">
                  <div className="flex h-[34px] w-[34px] items-center justify-center rounded-full border-[3px] border-leaf text-[12px] font-bold text-leaf">
                    {trustScore || '—'}
                  </div>
                  <div>
                    <b className="block text-[13px] text-primary">{trustScore ? `${trustScore} / 100` : 'Not rated'}</b>
                    <span className="text-[9.5px] text-on-surface-variant">Live account trust score</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <VerificationChip icon="verified" label="License Verified" active={form.mandiLicenseVerified} />
                  <VerificationChip icon="payments" label="GST Verified" active={form.gstVerified} />
                  <VerificationChip icon="monitor_weight" label="Accurate Weight" active={monthlyQuantity > 0} />
                  <VerificationChip icon="balance" label="Same-Day Payment" active={form.paymentImmediateCash} />
                </div>
              </section>

              <section className="soft-surface-card rounded-[16px] p-4 md:flex-1 md:p-4">
                <h3 className="mb-3 font-headline text-[15px] text-primary">Account Settings &amp; Security</h3>
                <div className="mb-1 flex items-center justify-between text-[12px] text-primary">
                  <span>Language</span>
                  <div className="flex rounded-full bg-surface-container-low p-1">
                    <button type="button" onClick={() => lang !== 'en' && toggleLanguage()} className={`rounded-full px-3 py-1.5 text-[10.5px] ${lang === 'en' ? 'bg-leaf text-white' : ''}`}>
                      English
                    </button>
                    <button type="button" onClick={() => lang !== 'hi' && toggleLanguage()} className={`rounded-full px-3 py-1.5 text-[10.5px] ${lang === 'hi' ? 'bg-leaf text-white' : ''}`}>
                      हिंदी
                    </button>
                  </div>
                </div>
                <Toggle compact label="SMS alerts for farmer inquiries" checked={form.smsAlerts} onChange={(v) => setField('smsAlerts', v)} />
                <Toggle compact label="WhatsApp/broadcast alerts" checked={form.whatsappAlerts} onChange={(v) => setField('whatsappAlerts', v)} />
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => setPasswordOpen(true)} className="min-h-[38px] flex-1 rounded-full border border-error/30 text-[11.5px] text-error">
                    Change PIN / Password
                  </button>
                  <button type="button" onClick={handleLogout} className="min-h-[38px] flex-1 rounded-full border border-error/30 text-[11.5px] text-error">
                    Log Out
                  </button>
                </div>
              </section>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="mt-4 min-h-[46px] w-full rounded-full bg-primary text-[13px] font-semibold text-on-primary sm:hidden"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>

      {payoutOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#183928]/35 p-4" role="dialog" aria-modal="true">
          <section className="w-full max-w-[520px] rounded-[20px] bg-white p-5 shadow-xl">
            <div className="mb-4">
              <h3 className="font-headline text-[18px] text-primary">Manage Payout Methods</h3>
              <p className="mt-1 text-[11.5px] text-on-surface-variant">Stored securely and used for farmer settlements.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Bank Name" value={form.bankName} onChange={(v) => setField('bankName', v)} />
              <Field label="Account Holder Name" value={form.bankAccountName} onChange={(v) => setField('bankAccountName', v)} />
              <Field label="Account Number" value={form.bankAccountNumber} onChange={(v) => setField('bankAccountNumber', v)} />
              <Field label="IFSC" value={form.bankIfsc} onChange={(v) => setField('bankIfsc', v)} />
              <div className="sm:col-span-2">
                <Field label="UPI ID" value={form.upiId} onChange={(v) => setField('upiId', v)} />
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setPayoutOpen(false)} className="min-h-[42px] rounded-full border border-outline-variant text-primary">Cancel</button>
              <button
                type="button"
                onClick={() => {
                  setPayoutOpen(false);
                  setMsg('Payout details updated locally. Save Changes to persist.');
                }}
                className="min-h-[42px] rounded-full bg-primary text-on-primary"
              >
                Done
              </button>
            </div>
          </section>
        </div>
      )}

      {passwordOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#183928]/35 p-4" role="dialog" aria-modal="true">
          <form onSubmit={handlePassword} className="w-full max-w-[420px] rounded-[20px] bg-white p-5 shadow-xl">
            <h3 className="font-headline text-[18px] text-primary">Change Password</h3>
            <div className="mt-4 space-y-3">
              <Field label="Current Password" type="password" value={passwordForm.currentPassword} onChange={(v) => setPasswordForm((c) => ({ ...c, currentPassword: v }))} />
              <Field label="New Password" type="password" value={passwordForm.newPassword} onChange={(v) => setPasswordForm((c) => ({ ...c, newPassword: v }))} />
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
              <img src={user.avatar_url} alt={displayName} className="h-20 w-20 rounded-full object-cover" />
              <div className="min-w-0 flex-1">
                <h2 className="font-headline text-[20px] text-primary">{displayName}</h2>
                <p className="text-[12px] text-on-surface-variant">{form.shopAddress || 'Address not set'}</p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              <div className="rounded-[12px] bg-sprout p-3 text-center"><b className="block text-primary">{trustScore ? `${trustScore} / 100` : '—'}</b><span className="text-[10px]">trust score</span></div>
              <div className="rounded-[12px] bg-sprout p-3 text-center"><b className="block text-primary">{monthlyQuantity ? `${monthlyQuantity} q` : '—'}</b><span className="text-[10px]">this month</span></div>
              <div className="rounded-[12px] bg-sprout p-3 text-center"><b className="block text-primary">{farmersServed || '—'}</b><span className="text-[10px]">farmers</span></div>
            </div>
            <button type="button" onClick={() => setPublicCard(false)} className="mt-4 min-h-[42px] w-full rounded-full border border-outline-variant text-primary">Close</button>
          </section>
        </div>
      )}
    </MobileShell>
  );
}
