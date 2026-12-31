import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { localizeMandiName } from '../../utils/i18n';

function Toggle({ checked, onChange, label, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-[28px] w-[50px] shrink-0 rounded-full border transition-colors disabled:cursor-wait disabled:opacity-60 ${
        checked ? 'border-[#183928] bg-[#183928]' : 'border-[#CED7C8] bg-[#E6EAE1]'
      }`}
    >
      <span
        className={`absolute left-[3px] top-[3px] h-[20px] w-[20px] rounded-full bg-white shadow-[0_1px_4px_rgba(24,57,40,0.22)] transition-transform ${
          checked ? 'translate-x-[22px]' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

function TraderToggle({ label, checked, onChange, compact = false }) {
  return (
    <div
      className={`flex items-center justify-between gap-3 text-[12px] text-primary ${
        compact ? 'min-h-[32px]' : 'min-h-[40px]'
      }`}
    >
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-label={label}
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
  const { user, traderProfile, updateProfile, refreshProfile, logout } = useAuth();
  const { lang, toggleLanguage, t } = useLanguage();
  const tx = t.profilePage;
  const navigate = useNavigate();

  // Shared & Farmer/Verifier/Admin state (Raja)
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [district, setDistrict] = useState(user?.district || 'Kanpur Dehat, UP');
  const [address, setAddress] = useState(user?.address || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [msgIsError, setMsgIsError] = useState(false);
  const [editing, setEditing] = useState(false);
  const [priceAlerts, setPriceAlerts] = useState([]);
  const [alertCrops, setAlertCrops] = useState([]);
  const [alertMandis, setAlertMandis] = useState([]);
  const [alertsLoading, setAlertsLoading] = useState(true);
  const [alertsError, setAlertsError] = useState('');
  const [alertModalOpen, setAlertModalOpen] = useState(false);
  const [alertSaving, setAlertSaving] = useState(false);
  const [updatingAlertId, setUpdatingAlertId] = useState(null);
  const [alertForm, setAlertForm] = useState({
    cropId: '',
    mandiId: '',
    thresholdPrice: '',
    direction: 'above',
  });
  const [smsAlerts, setSmsAlerts] = useState(true);
  const [dailyDigest, setDailyDigest] = useState(true);
  const [crops, setCrops] = useState([
    { name: 'Wheat', hindi: 'Gehun', icon: '🌾' },
    { name: 'Paddy', hindi: 'Dhaan', icon: '🌾' },
    { name: 'Mustard', hindi: 'Sarso', icon: '🌱' },
  ]);
  const [addingCrop, setAddingCrop] = useState(false);
  const [newCrop, setNewCrop] = useState('');
  const [profileStats, setProfileStats] = useState({
    verifiedReports: 0,
    totalReports: 0,
    reviewedReports: 0,
    hasProofReport: false,
  });

  // Trader Shop Profile & Business Settings state (Shekhar)
  const [publicCard, setPublicCard] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [payoutOpen, setPayoutOpen] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '' });
  const [traderForm, setTraderForm] = useState(null);

  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name || '');
    setDistrict(user.district || 'Kanpur Dehat, UP');
    setAddress(user.address || '');
    setPhone(user.phone || '');
    setTraderForm({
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

  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview('');
      return undefined;
    }
    const previewUrl = URL.createObjectURL(avatarFile);
    setAvatarPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [avatarFile]);

  useEffect(() => {
    if (!user || user.role === 'trader') return undefined;
    let active = true;
    const loadPriceAlertData = async () => {
      try {
        const [alertData, cropData, mandiData, myReportsData] = await Promise.all([
          apiRequest('/api/prices/alerts'),
          apiRequest('/api/crops'),
          apiRequest('/api/mandis'),
          apiRequest('/api/reports/mine').catch(() => ({ reports: [] })),
        ]);
        if (!active) return;
        const cropsList = cropData.crops || [];
        const mandisList = mandiData.mandis || [];
        const myReports = myReportsData.reports || [];
        setProfileStats({
          totalReports: myReports.length,
          verifiedReports: myReports.filter((r) => r.status === 'verified').length,
          reviewedReports: myReports.filter((r) => ['verified', 'rejected', 'flagged'].includes(r.status)).length,
          hasProofReport: myReports.some((r) => Boolean(r.receipt_name || r.receiptUrl)),
        });
        setPriceAlerts(alertData.alerts || []);
        setAlertCrops(cropsList);
        setAlertMandis(mandisList);
        setAlertForm((current) => ({
          ...current,
          cropId: current.cropId || cropsList[0]?.id || '',
          mandiId: current.mandiId || mandisList[0]?.id || '',
        }));
      } catch (error) {
        if (active) setAlertsError(error.message);
      } finally {
        if (active) setAlertsLoading(false);
      }
    };
    loadPriceAlertData();
    return () => {
      active = false;
    };
  }, [user]);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  if (!user || (user.role === 'trader' && !traderForm)) {
    return (
      <MobileShell wide>
        <div className="rounded-[20px] bg-white p-6 text-[13px] text-on-surface-variant">
          Loading profile...
        </div>
      </MobileShell>
    );
  }

  // -------------------------------------------------------------------------
  // Trader Shop Profile & Business Settings (Shekhar)
  // -------------------------------------------------------------------------
  if (user.role === 'trader') {
    const setField = (key, value) => setTraderForm((current) => ({ ...current, [key]: value }));

    const handleTraderSave = async (event) => {
      event.preventDefault();
      setSaving(true);
      setMsg('');
      try {
        await updateProfile({
          ...traderForm,
          mandiLicenseExpiry: String(traderForm.mandiLicenseExpiry || '').slice(0, 10),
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

    const displayName =
      traderForm.registeredBusinessName ||
      traderForm.organizationName ||
      traderForm.fullName ||
      'Business name';
    const commodities = traderProfile?.commodities || [];
    const rating = Number(traderProfile?.rating || 0);
    const reviewCount = Number(traderProfile?.reviewCount || 0);
    const monthlyQuantity = Number(traderProfile?.monthlyQuantityQ || 0);
    const farmersServed = Number(traderProfile?.farmersServed || 0);
    const traderTrustScore = Number(user.trust_score || 0);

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

          <form id="trader-profile-form" onSubmit={handleTraderSave}>
            {msg && (
              <div className="mb-3 rounded-[12px] bg-sprout px-3 py-2 text-[12px] text-primary">
                {msg}
              </div>
            )}

            <section className="glass-price-card flex min-h-[128px] flex-col gap-4 rounded-[18px] border border-white/80 p-4 sm:flex-row sm:items-center sm:px-5">
              <div className="flex min-w-0 flex-1 items-center gap-4">
                <img
                  src={user.avatar_url || '/assets/farmer-avatar.webp'}
                  alt={displayName}
                  className="h-[82px] w-[82px] shrink-0 rounded-full border-[3px] border-white object-cover shadow-[0_8px_20px_rgba(24,57,40,0.16)]"
                />
                <div className="min-w-0">
                  <h2 className="truncate font-headline text-[21px] text-primary">{displayName}</h2>
                  <p className="mt-1 truncate text-[11.5px] text-on-surface-variant">
                    {traderForm.shopAddress || 'Shop address not set'}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {traderForm.mandiLicenseVerified && (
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
                  <b className="block text-[15px] text-primary">
                    {traderTrustScore ? `${traderTrustScore} / 100` : '—'}
                  </b>
                  <span className="block text-[9.5px] text-on-surface-variant">Trader Trust</span>
                </div>
                <div className="rounded-[10px] bg-white/75 px-2 py-3 text-center">
                  <Icon name="inventory_2" className="text-[16px] text-leaf" />
                  <b className="block text-[15px] text-primary">
                    {monthlyQuantity ? `${monthlyQuantity.toLocaleString('en-IN')} q` : '—'}
                  </b>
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
                    <Field label="Mandi License Number" value={traderForm.mandiLicenseNumber} onChange={(v) => setField('mandiLicenseNumber', v)} />
                    <Field
                      label="License Expiry"
                      type="date"
                      value={String(traderForm.mandiLicenseExpiry || '').slice(0, 10)}
                      onChange={(v) => setField('mandiLicenseExpiry', v)}
                    />
                    <Field label="Registered Business Name" value={traderForm.registeredBusinessName} onChange={(v) => setField('registeredBusinessName', v)} />
                    <Field label="GSTIN / Tax ID" value={traderForm.gstin} onChange={(v) => setField('gstin', v)} />
                    <Field label="Shop Owner / Proprietor" value={traderForm.shopOwnerName} onChange={(v) => setField('shopOwnerName', v)} />
                    <Field label="Contact Phone" value={traderForm.shopPhone} onChange={(v) => setField('shopPhone', v)} type="tel" />
                    <div className="sm:col-span-2">
                      <Field label="Shop Address" value={traderForm.shopAddress} onChange={(v) => setField('shopAddress', v)} />
                    </div>
                  </div>
                  <div className="mt-3">
                    <span className="font-label text-[11.5px] text-on-surface-variant">
                      Primary Commodities Purchased
                    </span>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {commodities.length ? (
                        commodities.map((crop) => (
                          <span
                            key={crop}
                            className="inline-flex items-center gap-1 rounded-full border border-outline-variant/80 bg-white px-2.5 py-1.5 text-[11px] text-primary"
                          >
                            {crop}
                          </span>
                        ))
                      ) : (
                        <span className="text-[11px] text-on-surface-variant">
                          No active commodity offers
                        </span>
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
                    <Field compact label="Weighbridge / Kanta Details" value={traderForm.weighbridgeName} onChange={(v) => setField('weighbridgeName', v)} />
                    <Field compact label="Operating Hours" value={traderForm.operatingHours} onChange={(v) => setField('operatingHours', v)} />
                    <Field compact label="Accepting lots after" value={traderForm.acceptingLotsAfter} onChange={(v) => setField('acceptingLotsAfter', v)} />
                  </div>
                  <TraderToggle
                    compact
                    label="Provide moisture-testing service on-spot"
                    checked={traderForm.moistureTestingAvailable}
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
                  <p className="mb-2 text-[10.5px] text-on-surface-variant">
                    Payment methods configured for instant settlement
                  </p>
                  <div className="border-t border-outline-variant/40 pt-2">
                    <TraderToggle compact label="Immediate Cash" checked={traderForm.paymentImmediateCash} onChange={(v) => setField('paymentImmediateCash', v)} />
                    <TraderToggle compact label="UPI / Immediate Bank Transfer" checked={traderForm.paymentUpi} onChange={(v) => setField('paymentUpi', v)} />
                    <TraderToggle compact label="RTGS / NEFT" checked={traderForm.paymentRtgsNeft} onChange={(v) => setField('paymentRtgsNeft', v)} />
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
                  <h3 className="mb-2 font-headline text-[14px] text-primary">
                    Trader Trust &amp; Quality Compliance
                  </h3>
                  <div className="mb-2 flex items-center gap-3">
                    <div className="flex h-[34px] w-[34px] items-center justify-center rounded-full border-[3px] border-leaf text-[12px] font-bold text-leaf">
                      {traderTrustScore || '—'}
                    </div>
                    <div>
                      <b className="block text-[13px] text-primary">
                        {traderTrustScore ? `${traderTrustScore} / 100` : 'Not rated'}
                      </b>
                      <span className="text-[9.5px] text-on-surface-variant">
                        Live account trust score
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <VerificationChip icon="verified" label="License Verified" active={traderForm.mandiLicenseVerified} />
                    <VerificationChip icon="payments" label="GST Verified" active={traderForm.gstVerified} />
                    <VerificationChip icon="monitor_weight" label="Accurate Weight" active={monthlyQuantity > 0} />
                    <VerificationChip icon="balance" label="Same-Day Payment" active={traderForm.paymentImmediateCash} />
                  </div>
                </section>

                <section className="soft-surface-card rounded-[16px] p-4 md:flex-1 md:p-4">
                  <h3 className="mb-3 font-headline text-[15px] text-primary">
                    Account Settings &amp; Security
                  </h3>
                  <div className="mb-1 flex items-center justify-between text-[12px] text-primary">
                    <span>Language</span>
                    <div className="flex rounded-full bg-surface-container-low p-1">
                      <button
                        type="button"
                        onClick={() => lang !== 'en' && toggleLanguage()}
                        className={`rounded-full px-3 py-1.5 text-[10.5px] ${
                          lang === 'en' ? 'bg-leaf text-white' : ''
                        }`}
                      >
                        English
                      </button>
                      <button
                        type="button"
                        onClick={() => lang !== 'hi' && toggleLanguage()}
                        className={`rounded-full px-3 py-1.5 text-[10.5px] ${
                          lang === 'hi' ? 'bg-leaf text-white' : ''
                        }`}
                      >
                        हिंदी
                      </button>
                    </div>
                  </div>
                  <TraderToggle compact label="SMS alerts for farmer inquiries" checked={traderForm.smsAlerts} onChange={(v) => setField('smsAlerts', v)} />
                  <TraderToggle compact label="WhatsApp/broadcast alerts" checked={traderForm.whatsappAlerts} onChange={(v) => setField('whatsappAlerts', v)} />
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPasswordOpen(true)}
                      className="min-h-[38px] flex-1 rounded-full border border-error/30 text-[11.5px] text-error"
                    >
                      Change PIN / Password
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="min-h-[38px] flex-1 rounded-full border border-error/30 text-[11.5px] text-error"
                    >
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
                <p className="mt-1 text-[11.5px] text-on-surface-variant">
                  Stored securely and used for farmer settlements.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Bank Name" value={traderForm.bankName} onChange={(v) => setField('bankName', v)} />
                <Field label="Account Holder Name" value={traderForm.bankAccountName} onChange={(v) => setField('bankAccountName', v)} />
                <Field label="Account Number" value={traderForm.bankAccountNumber} onChange={(v) => setField('bankAccountNumber', v)} />
                <Field label="IFSC" value={traderForm.bankIfsc} onChange={(v) => setField('bankIfsc', v)} />
                <div className="sm:col-span-2">
                  <Field label="UPI ID" value={traderForm.upiId} onChange={(v) => setField('upiId', v)} />
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setPayoutOpen(false)} className="min-h-[42px] rounded-full border border-outline-variant text-primary">
                  Cancel
                </button>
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
                <button type="button" onClick={() => setPasswordOpen(false)} className="min-h-[42px] rounded-full border border-outline-variant text-primary">
                  Cancel
                </button>
                <button type="submit" className="min-h-[42px] rounded-full bg-primary text-on-primary">
                  Change Password
                </button>
              </div>
            </form>
          </div>
        )}

        {publicCard && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#183928]/35 p-4" role="dialog" aria-modal="true" onClick={() => setPublicCard(false)}>
            <section className="w-full max-w-[520px] rounded-[20px] bg-white p-5 shadow-xl" onClick={(event) => event.stopPropagation()}>
              <div className="flex items-start gap-4">
                <img src={user.avatar_url || '/assets/farmer-avatar.webp'} alt={displayName} className="h-20 w-20 rounded-full object-cover" />
                <div className="min-w-0 flex-1">
                  <h2 className="font-headline text-[20px] text-primary">{displayName}</h2>
                  <p className="text-[12px] text-on-surface-variant">
                    {traderForm.shopAddress || 'Address not set'}
                  </p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                <div className="rounded-[12px] bg-sprout p-3 text-center">
                  <b className="block text-primary">{traderTrustScore ? `${traderTrustScore} / 100` : '—'}</b>
                  <span className="text-[10px]">trust score</span>
                </div>
                <div className="rounded-[12px] bg-sprout p-3 text-center">
                  <b className="block text-primary">{monthlyQuantity ? `${monthlyQuantity} q` : '—'}</b>
                  <span className="text-[10px]">this month</span>
                </div>
                <div className="rounded-[12px] bg-sprout p-3 text-center">
                  <b className="block text-primary">{farmersServed || '—'}</b>
                  <span className="text-[10px]">farmers</span>
                </div>
              </div>
              <button type="button" onClick={() => setPublicCard(false)} className="mt-4 min-h-[42px] w-full rounded-full border border-outline-variant text-primary">
                Close
              </button>
            </section>
          </div>
        )}
      </MobileShell>
    );
  }

  // -------------------------------------------------------------------------
  // Farmer / Verifier / Admin Profile with Price Alerts Watchlist (Raja)
  // -------------------------------------------------------------------------
  const handleFarmerSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMsg('');
    try {
      const profilePatch = { fullName, district, address, phone, language: lang };
      if (avatarFile) {
        const formData = new FormData();
        Object.entries(profilePatch).forEach(([key, value]) => formData.append(key, value));
        formData.append('avatar', avatarFile);
        await apiRequest('/api/me', { method: 'PATCH', body: formData, isFormData: true });
        await refreshProfile();
      } else {
        await updateProfile(profilePatch);
      }
      setAvatarFile(null);
      setMsg(tx.profileUpdated);
      setMsgIsError(false);
      setEditing(false);
    } catch (error) {
      setMsg(error.message);
      setMsgIsError(true);
    } finally {
      setSaving(false);
    }
  };

  const cancelFarmerEdit = () => {
    setFullName(user.full_name || '');
    setDistrict(user.district || 'Kanpur Dehat, UP');
    setAddress(user.address || '');
    setPhone(user.phone || '');
    setAvatarFile(null);
    setMsg('');
    setMsgIsError(false);
    setEditing(false);
  };

  const handleAvatarChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setAvatarFile(null);
      setMsg(tx.photoError);
      setMsgIsError(true);
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setAvatarFile(null);
      setMsg(tx.photoError);
      setMsgIsError(true);
      return;
    }
    setMsg('');
    setMsgIsError(false);
    setAvatarFile(file);
  };

  const addCrop = (event) => {
    event.preventDefault();
    const name = newCrop.trim();
    if (!name) return;
    setCrops((current) => [...current, { name, hindi: '', icon: '🌱' }]);
    setNewCrop('');
    setAddingCrop(false);
  };

  const handleCreatePriceAlert = async (event) => {
    event.preventDefault();
    setAlertSaving(true);
    setAlertsError('');
    try {
      const { alert } = await apiRequest('/api/prices/alerts', {
        method: 'POST',
        body: alertForm,
      });
      setPriceAlerts((current) => [alert, ...current]);
      setAlertModalOpen(false);
      setAlertForm((current) => ({ ...current, thresholdPrice: '' }));
    } catch (error) {
      setAlertsError(error.message);
    } finally {
      setAlertSaving(false);
    }
  };

  const handlePriceAlertToggle = async (alert, isActive) => {
    setUpdatingAlertId(alert.id);
    setAlertsError('');
    try {
      await apiRequest(`/api/prices/alerts/${alert.id}`, {
        method: 'PATCH',
        body: { isActive },
      });
      setPriceAlerts((current) =>
        current.map((item) => (item.id === alert.id ? { ...item, is_active: isActive } : item))
      );
    } catch (error) {
      setAlertsError(error.message);
    } finally {
      setUpdatingAlertId(null);
    }
  };

  const handleDeletePriceAlert = async (id) => {
    setAlertsError('');
    try {
      await apiRequest(`/api/prices/alerts/${id}`, { method: 'DELETE' });
      setPriceAlerts((current) => current.filter((alert) => alert.id !== id));
    } catch (error) {
      setAlertsError(error.message);
    }
  };

  const trustScore = Math.max(0, Math.min(100, Number(user?.trust_score ?? 60)));
  const isValidator = user.role === 'verifier' || (user.role !== 'admin' && trustScore >= 80);
  const accuracyPct = profileStats.reviewedReports > 0
    ? Math.round((profileStats.verifiedReports / profileStats.reviewedReports) * 100)
    : null;
  const peerVotesCount = Number(user?.votes_cast || 0);
  const memberSinceText = user?.created_at
    ? new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
        month: 'short',
        year: 'numeric',
      }).format(new Date(user.created_at))
    : null;
  const pointsToValidator = Math.max(0, 80 - trustScore);
  const pointsToMax = Math.max(0, 100 - trustScore);
  const levelLabel = isValidator
    ? (lang === 'hi' ? 'विश्वसनीय सत्यापक' : 'Trusted Validator')
    : (lang === 'hi' ? 'समुदाय सदस्य' : 'Community Member');
  const nextMilestoneText = isValidator
    ? (pointsToMax > 0
        ? (lang === 'hi'
            ? `100 के लिए +${pointsToMax} अंक शेष`
            : `+${pointsToMax} pts to reach 100/100 score`)
        : (lang === 'hi' ? 'शीर्ष भरोसा स्तर प्राप्त' : 'Top trust level achieved'))
    : (lang === 'hi'
        ? `सत्यापक बनने के लिए +${pointsToValidator} अंक शेष (80/100)`
        : `+${pointsToValidator} pts until Validator access (80/100)`);
  const earnedBadges = [
    ...(profileStats.reviewedReports > 0 && accuracyPct === 100
      ? [{ icon: 'verified', label: tx.accuracy, color: '#2C8E4A' }]
      : []),
    ...(profileStats.hasProofReport
      ? [{ icon: 'stars', label: tx.parchiContributor, color: '#C58A1A' }]
      : []),
    ...(isValidator
      ? [{ icon: 'verified_user', label: levelLabel, color: '#2C8E4A' }]
      : []),
  ];

  return (
    <MobileShell wide dashboardHeader>
      <div className="mx-auto w-full max-w-[1504px] pb-2">
        <div className="mb-5 flex items-center gap-2 text-[12px] font-medium text-[#536559]">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#E7F0DF] text-[#183928]">
            <Icon name="edit" className="text-[15px]" />
          </span>
          <span>{tx.breadcrumbHome}</span>
          <span className="text-[#A0AA9F]">›</span>
          <span className="text-[#536559]">{tx.breadcrumbProfile}</span>
        </div>

        <header className="mb-5">
          <h1 className="font-headline text-[25px] leading-tight font-semibold tracking-[-0.02em] text-primary">
            {tx.title}
          </h1>
          <p className="mt-1 text-[13px] text-[#536559]">{tx.subtitle}</p>
        </header>

        <section className="glass-price-card mb-5 flex min-h-[138px] items-center justify-between rounded-[18px] px-5 py-4 max-md:flex-col max-md:items-stretch max-md:gap-4 md:px-7">
          <div className="flex min-w-0 items-center gap-5">
            <img
              src={avatarPreview || user?.avatar_url || '/assets/farmer-avatar.webp'}
              alt={fullName || tx.farmer}
              className="h-[96px] w-[96px] shrink-0 rounded-[16px] border-2 border-white object-cover shadow-[0_5px_14px_rgba(24,57,40,0.14)]"
            />
            <div className="min-w-0">
              <h2 className="truncate font-headline text-[24px] font-semibold leading-tight text-primary">
                {fullName || tx.farmer}
              </h2>
              <p className="mt-1 text-[12.5px] text-[#536559]">
                {district}
                {memberSinceText
                  ? ` • ${lang === 'hi' ? `${memberSinceText} से सदस्य` : `Member since ${memberSinceText}`}`
                  : ''}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 rounded-full border border-[#DCE5D7] bg-[#EDF3E9]/70 px-2 py-1 text-[#536559]">
                  <Icon name="verified" filled className="text-[13px] text-[#2C8E4A]" />
                  {user.role === 'verifier' ? 'Community Verifier' : user.role === 'admin' ? 'System Admin' : tx.verifiedFarmer}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#EBE6C8] bg-[#FBF9E8] px-2 py-1 text-[#536559]">
                  <Icon name="stars" filled className="text-[13px] text-[#C58A1A]" />
                  {levelLabel}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 max-md:ml-[116px] max-md:flex-wrap md:gap-3">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex h-[38px] items-center gap-2 rounded-[7px] bg-[#183928] px-4 text-[12.5px] font-medium text-white shadow-[0_4px_12px_rgba(24,57,40,0.16)] transition hover:bg-[#234F37]"
            >
              <Icon name="edit" className="text-[16px]" />
              {tx.editProfile}
            </button>
            <div className="ml-2 hidden items-stretch gap-2 xl:flex">
              {[
                { icon: 'stars', filled: true, value: `${trustScore}/100`, label: tx.trustScore, color: '#C58A1A' },
                { icon: 'verified', filled: true, value: String(profileStats.verifiedReports), label: tx.verifiedReports, color: '#2C8E4A' },
                { icon: 'volunteer_activism', filled: false, value: String(peerVotesCount), label: tx.peerVotes, color: '#2C8E4A' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="flex min-w-[108px] items-center gap-2 rounded-[12px] border border-[#EDF0E8] bg-white/90 px-3 py-2.5"
                >
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#F4F7EF]">
                    <Icon name={stat.icon} filled={stat.filled} className="text-[17px]" style={{ color: stat.color }} />
                  </span>
                  <span>
                    <span className="block text-[13px] font-semibold leading-none text-primary">{stat.value}</span>
                    <span className="mt-1 block whitespace-nowrap text-[9.5px] leading-none text-[#536559]">{stat.label}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(300px,0.82fr)]">
          <div className="flex min-w-0 flex-col gap-5">
            <section className="rounded-[18px] border border-[#EDF0E8] bg-white p-5 shadow-card">
              <h2 className="mb-4 font-headline text-[14.5px] font-semibold text-primary">
                {tx.personalFarmDetails}
              </h2>
              <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
                <div>
                  <p className="mb-1.5 flex items-center gap-2 text-[10.5px] text-[#536559]">
                    <Icon name="call" className="text-[15px] text-[#A0AA9F]" />
                    {tx.phoneNumber}
                  </p>
                  <p className="text-[13.5px] font-semibold text-primary">
                    {phone || user.email || '—'}
                    <span className="ml-2 inline-flex items-center gap-1 text-[10.5px] font-normal text-[#2C8E4A]">
                      <Icon name="verified" filled className="text-[13px]" /> {tx.verified}
                    </span>
                  </p>
                </div>
                <div>
                  <p className="mb-1.5 flex items-center gap-2 text-[10.5px] text-[#536559]">
                    <Icon name="location_on" className="text-[15px] text-[#A0AA9F]" />
                    {tx.villageDistrict}
                  </p>
                  <p className="text-[13.5px] font-semibold text-primary">{district}</p>
                </div>
                <div>
                  <p className="mb-1.5 flex items-center gap-2 text-[10.5px] text-[#536559]">
                    <Icon name="home_pin" className="text-[15px] text-[#A0AA9F]" />
                    {tx.address}
                  </p>
                  <p className="break-words text-[13.5px] font-semibold text-primary">{address || '—'}</p>
                </div>
                <div>
                  <p className="mb-1.5 flex items-center gap-2 text-[10.5px] text-[#536559]">
                    <Icon name="account_balance" className="text-[15px] text-[#A0AA9F]" />
                    {tx.primaryMandi}
                  </p>
                  <p className="text-[13.5px] font-semibold text-primary">
                    {alertMandis[0] ? localizeMandiName(alertMandis[0], lang) : district}
                  </p>
                </div>
              </div>

              <div className="mt-6">
                <h3 className="mb-2.5 text-[12.5px] font-semibold text-primary">{tx.myGrownCrops}</h3>
                <div className="flex flex-wrap items-center gap-2">
                  {crops.map((crop) => (
                    <span
                      key={`${crop.name}-${crop.hindi}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE5D7] bg-[#F7F9F4] px-3 py-1.5 text-[11.5px] font-medium text-primary"
                    >
                      <span className="text-[14px]">{crop.icon}</span>
                      {lang === 'hi' ? tx.cropNames[crop.name] || crop.name : crop.name}
                      {lang !== 'hi' && crop.hindi && (
                        <span className="text-[#536559]">({crop.hindi})</span>
                      )}
                    </span>
                  ))}
                  {addingCrop ? (
                    <form onSubmit={addCrop} className="flex items-center gap-1">
                      <input
                        autoFocus
                        value={newCrop}
                        onChange={(event) => setNewCrop(event.target.value)}
                        placeholder={tx.cropName}
                        className="h-8 w-28 rounded-full border border-[#CAD7C4] px-3 text-[11.5px]"
                      />
                      <button type="submit" className="h-8 rounded-full bg-[#183928] px-3 text-[11.5px] text-white">
                        {tx.add}
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAddingCrop(true)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#DCE5D7] bg-[#F7F9F4] px-3 text-[11.5px] font-medium text-[#536559]"
                    >
                      <span className="text-[16px]">＋</span>
                      {tx.addCrop}
                    </button>
                  )}
                </div>
              </div>
            </section>

            <section className="rounded-[18px] border border-[#EDF0E8] bg-white p-5 shadow-card">
              <h2 className="font-headline text-[14.5px] font-semibold text-primary">
                {tx.priceAlertsWatchlist}
              </h2>
              <p className="mt-1 text-[11.5px] text-[#536559]">{tx.alertsDescription}</p>

              {alertsError && (
                <p role="alert" className="mt-3 rounded-[8px] bg-[#FFF1E1] px-3 py-2 text-[11.5px] text-[#6F3B00]">
                  {alertsError}
                </p>
              )}

              <div className="mt-5 divide-y divide-[#EEF1EA]">
                {alertsLoading ? (
                  <p className="py-3 text-[11.5px] text-[#536559]">{tx.loadingPriceAlerts}</p>
                ) : priceAlerts.length ? (
                  priceAlerts.map((alert) => (
                    <div key={alert.id} className="flex items-center justify-between gap-3 py-3 first:pt-0">
                      <div className="min-w-0">
                        <p className="truncate text-[12.5px] font-semibold text-primary">
                          {alert.crop_name_en}
                          {alert.crop_name_hi ? ` (${alert.crop_name_hi})` : ''} •{' '}
                          {localizeMandiName(alert.mandi_name, lang)}
                        </p>
                        <p className="mt-1 text-[10.5px] text-[#536559]">
                          {tx.notify}{' '}
                          {alert.direction === 'above' ? tx.priceAlertAbove : tx.priceAlertBelow} ₹
                          {Number(alert.threshold_price).toLocaleString('en-IN')} /q
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          aria-label={tx.deletePriceAlert.replace(
                            '{crop}',
                            lang === 'hi' ? alert.crop_name_hi || alert.crop_name_en : alert.crop_name_en
                          )}
                          onClick={() => handleDeletePriceAlert(alert.id)}
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[#738277] transition hover:bg-[#FEE8E6] hover:text-[#B42318]"
                        >
                          <Icon name="delete" className="text-[17px]" />
                        </button>
                        <Toggle
                          checked={alert.is_active}
                          onChange={(isActive) => handlePriceAlertToggle(alert, isActive)}
                          label={tx.priceAlertLabel.replace(
                            '{crop}',
                            lang === 'hi' ? alert.crop_name_hi || alert.crop_name_en : alert.crop_name_en
                          )}
                          disabled={updatingAlertId === alert.id}
                        />
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="py-3 text-[11.5px] text-[#536559]">{tx.noPriceAlerts}</p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setAlertModalOpen(true)}
                disabled={alertsLoading || !alertCrops.length || !alertMandis.length}
                className="mt-4 flex h-[38px] w-full items-center justify-center gap-2 rounded-[7px] border border-[#AEBBA9] bg-white text-[12.5px] font-medium text-[#536559] transition hover:bg-[#F7F9F4]"
              >
                <span className="text-[16px]">＋</span>
                {alertsLoading ? tx.loadingAlertOptions : tx.createNewPriceAlert}
              </button>
            </section>
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            <section className="rounded-[18px] border border-[#EDF0E8] bg-white p-5 shadow-card">
              <h2 className="font-headline text-[14.5px] font-semibold text-primary">
                {tx.trustBadges}
              </h2>
              <div className="mt-3 flex items-end gap-2">
                <span className="font-headline text-[34px] leading-none font-semibold text-primary">
                  {trustScore}
                </span>
                <span className="mb-0.5 text-[15px] text-[#536559]">/ 100</span>
                <span className="mb-0.5 ml-2 inline-flex items-center gap-1 rounded-full bg-[#F9F7E8] px-2.5 py-1 text-[9.5px] text-[#536559]">
                  <Icon name="stars" filled className="text-[12px] text-[#C58A1A]" />
                  {levelLabel}
                </span>
              </div>
              <p className="mt-2 text-[10.5px] text-[#536559]">
                {profileStats.verifiedReports} {tx.verifiedReports}
                {accuracyPct !== null
                  ? ` • ${accuracyPct}% ${lang === 'hi' ? 'सटीकता' : 'Accuracy'}`
                  : profileStats.totalReports > 0
                    ? ` • ${profileStats.totalReports} ${lang === 'hi' ? 'कुल रिपोर्ट' : 'Submitted'}`
                    : ''}
              </p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#E9EEE4]">
                <div className="h-full rounded-full bg-[#4A8C3C] transition-[width] duration-700 ease-out" style={{ width: `${trustScore}%` }} />
              </div>
              <p className="mt-2 text-[10.5px] text-[#2C8E4A]">{nextMilestoneText}</p>

              <div className="my-4 h-px bg-[#EDF0E8]" />
              <h3 className="text-[12.5px] font-semibold text-primary">{tx.earnedBadges}</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {earnedBadges.length ? (
                  earnedBadges.map((badge) => (
                    <span
                      key={badge.label}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E1E8DB] bg-[#F7F9F4] px-2.5 py-1.5 text-[10.5px] text-[#536559]"
                    >
                      <Icon name={badge.icon} filled className="text-[13px]" style={{ color: badge.color }} />
                      {badge.label}
                    </span>
                  ))
                ) : (
                  <p className="text-[11px] text-[#536559]">
                    {lang === 'hi'
                      ? 'रसीद के साथ भाव रिपोर्ट करके बैज अर्जित करें।'
                      : 'Submit receipt-backed reports to earn verified badges.'}
                  </p>
                )}
              </div>
            </section>

            <section className="rounded-[18px] border border-[#EDF0E8] bg-white p-5 shadow-card">
              <h2 className="font-headline text-[14.5px] font-semibold text-primary">
                {tx.preferencesAccount}
              </h2>

              <div className="mt-4">
                <p className="mb-2 text-[11.5px] font-semibold text-primary">{tx.appLanguage}</p>
                <div className="grid grid-cols-2 gap-1 rounded-[7px] bg-[#E9EEE4] p-1">
                  <button
                    type="button"
                    onClick={() => lang !== 'en' && toggleLanguage()}
                    className={`h-[34px] rounded-[5px] text-[11.5px] transition ${
                      lang === 'en' ? 'bg-[#183928] font-medium text-white shadow-sm' : 'text-[#536559]'
                    }`}
                  >
                    {tx.english}
                  </button>
                  <button
                    type="button"
                    onClick={() => lang !== 'hi' && toggleLanguage()}
                    className={`h-[34px] rounded-[5px] text-[11.5px] transition ${
                      lang === 'hi' ? 'bg-[#183928] font-medium text-white shadow-sm' : 'text-[#536559]'
                    }`}
                  >
                    {tx.hindi}
                  </button>
                </div>
              </div>

              <div className="mt-4">
                <p className="mb-2 text-[11.5px] font-semibold text-primary">{tx.notifications}</p>
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[11.5px] text-primary">{tx.smsRateAlerts}</span>
                    <Toggle checked={smsAlerts} onChange={setSmsAlerts} label={tx.smsRateAlerts} />
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[11.5px] text-primary">{tx.dailyDigest}</span>
                    <Toggle checked={dailyDigest} onChange={setDailyDigest} label={tx.dailyDigest} />
                  </div>
                </div>
              </div>

              {(user.role === 'verifier' || trustScore >= 80) && user.role !== 'admin' && (
                <button
                  type="button"
                  onClick={() => navigate('/verifier')}
                  className="mt-5 flex h-[38px] w-full items-center justify-center rounded-[7px] border border-[#AEBBA9] bg-white text-[11.5px] font-medium text-[#183928]"
                >
                  Open Verifier Queue <span className="ml-1">→</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="mt-2 flex h-[38px] w-full items-center justify-center rounded-[7px] border border-[#E9D6D2] bg-[#FFF7F5] text-[11.5px] font-medium text-[#B42318]"
              >
                {tx.logout}
              </button>
            </section>
          </div>
        </div>
      </div>

      {alertModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#183928]/25 px-4 py-6 backdrop-blur-sm">
          <form
            onSubmit={handleCreatePriceAlert}
            className="my-auto w-full max-w-[480px] rounded-[20px] border border-white bg-white p-5 shadow-[0_24px_70px_rgba(24,57,40,0.22)]"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-semibold text-primary">{tx.alertTitle}</h2>
              <button
                type="button"
                aria-label={tx.closeCreateAlert}
                onClick={() => setAlertModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F1F4EA] text-[#536559]"
              >
                <Icon name="close" className="text-[18px]" />
              </button>
            </div>
            <p className="mb-4 text-[12px] text-[#536559]">{tx.alertInstructions}</p>
            {alertsError && (
              <p role="alert" className="mb-3 rounded-[8px] bg-[#FFF1E1] px-3 py-2 text-[11.5px] text-[#6F3B00]">
                {alertsError}
              </p>
            )}
            <label className="mb-3 block">
              <span className="mb-1.5 block text-[11.5px] font-medium text-[#536559]">{tx.crop}</span>
              <select
                required
                value={alertForm.cropId}
                onChange={(event) => setAlertForm((current) => ({ ...current, cropId: event.target.value }))}
                className="h-[44px] w-full rounded-[10px] border border-[#D9E1D4] px-3 text-[13.5px]"
              >
                {alertCrops.map((crop) => (
                  <option key={crop.id} value={crop.id}>
                    {crop.name_en}
                    {crop.name_hi ? ` (${crop.name_hi})` : ''}
                  </option>
                ))}
              </select>
            </label>
            <label className="mb-3 block">
              <span className="mb-1.5 block text-[11.5px] font-medium text-[#536559]">{tx.mandi}</span>
              <select
                required
                value={alertForm.mandiId}
                onChange={(event) => setAlertForm((current) => ({ ...current, mandiId: event.target.value }))}
                className="h-[44px] w-full rounded-[10px] border border-[#D9E1D4] px-3 text-[13.5px]"
              >
                {alertMandis.map((mandi) => (
                  <option key={mandi.id} value={mandi.id}>
                    {localizeMandiName(mandi, lang)}
                  </option>
                ))}
              </select>
            </label>
            <div className="mb-5 grid grid-cols-[1fr_1fr] gap-3">
              <label>
                <span className="mb-1.5 block text-[11.5px] font-medium text-[#536559]">
                  {tx.targetPrice}
                </span>
                <input
                  type="number"
                  required
                  min="1"
                  step="1"
                  value={alertForm.thresholdPrice}
                  onChange={(event) =>
                    setAlertForm((current) => ({ ...current, thresholdPrice: event.target.value }))
                  }
                  placeholder={tx.targetPricePlaceholder}
                  className="h-[44px] w-full rounded-[10px] border border-[#D9E1D4] px-3 text-[13.5px]"
                />
              </label>
              <label>
                <span className="mb-1.5 block text-[11.5px] font-medium text-[#536559]">
                  {tx.notifyWhen}
                </span>
                <select
                  value={alertForm.direction}
                  onChange={(event) =>
                    setAlertForm((current) => ({ ...current, direction: event.target.value }))
                  }
                  className="h-[44px] w-full rounded-[10px] border border-[#D9E1D4] px-3 text-[13.5px]"
                >
                  <option value="above">{tx.priceRisesAbove}</option>
                  <option value="below">{tx.priceFallsBelow}</option>
                </select>
              </label>
            </div>
            <button
              type="submit"
              disabled={alertSaving}
              className="h-[44px] w-full rounded-[8px] bg-[#183928] text-[13px] font-medium text-white disabled:opacity-60"
            >
              {alertSaving ? tx.savingAlert : tx.savePriceAlert}
            </button>
          </form>
        </div>
      )}

      {editing && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#183928]/25 px-4 py-4 backdrop-blur-sm">
          <form
            onSubmit={handleFarmerSave}
            className="max-h-[calc(100dvh-2rem)] w-full max-w-[480px] overflow-y-auto rounded-[20px] border border-white bg-white p-5 shadow-[0_24px_70px_rgba(24,57,40,0.22)]"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-semibold text-primary">{tx.editProfile}</h2>
              <button
                type="button"
                aria-label={tx.closeEditProfile}
                onClick={cancelFarmerEdit}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F1F4EA] text-[#536559]"
              >
                <Icon name="close" className="text-[18px]" />
              </button>
            </div>
            {msg && (
              <p
                role={msgIsError ? 'alert' : 'status'}
                className={`mb-3 rounded-[8px] px-3 py-2 text-[12px] ${
                  msgIsError ? 'bg-[#FEE8E6] text-[#841C13]' : 'bg-sprout text-primary'
                }`}
              >
                {msg}
              </p>
            )}
            <div className="mb-4 flex items-center gap-3 rounded-[14px] border border-[#E5EADF] bg-[#F8FAF6] p-3">
              <img
                src={avatarPreview || user.avatar_url || '/assets/farmer-avatar.webp'}
                alt=""
                className="h-16 w-16 shrink-0 rounded-full border border-white object-cover shadow-sm"
              />
              <div className="min-w-0">
                <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-[9px] bg-[#E7F0DF] px-3 text-[12px] font-semibold text-primary hover:bg-[#DCEBD2]">
                  <Icon name="add_a_photo" className="text-[17px]" />
                  {tx.choosePhoto}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleAvatarChange}
                    className="sr-only"
                  />
                </label>
                <p className="mt-1.5 text-[10.5px] text-[#536559]">{tx.photoHint}</p>
              </div>
            </div>
            <label className="mb-3 block">
              <span className="mb-1.5 block text-[11.5px] font-medium text-[#536559]">{tx.fullName}</span>
              <input
                required
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                className="h-[44px] w-full rounded-[10px] border border-[#D9E1D4] px-3 text-[13.5px]"
              />
            </label>
            <label className="mb-3 block">
              <span className="mb-1.5 block text-[11.5px] font-medium text-[#536559]">{tx.villageDistrict}</span>
              <input
                value={district}
                onChange={(event) => setDistrict(event.target.value)}
                className="h-[44px] w-full rounded-[10px] border border-[#D9E1D4] px-3 text-[13.5px]"
              />
            </label>
            <label className="mb-3 block">
              <span className="mb-1.5 block text-[11.5px] font-medium text-[#536559]">{tx.address}</span>
              <textarea
                rows={2}
                maxLength={240}
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                placeholder={lang === 'hi' ? 'गाँव, पोस्ट, तहसील और पिन कोड' : 'Village, post office, tehsil and PIN code'}
                className="w-full resize-y rounded-[10px] border border-[#D9E1D4] px-3 py-2.5 text-[13.5px] focus:border-leaf focus:ring-2 focus:ring-leaf/20"
              />
            </label>
            <label className="mb-5 block">
              <span className="mb-1.5 block text-[11.5px] font-medium text-[#536559]">{tx.phoneNumber}</span>
              <input
                type="tel"
                required
                autoComplete="tel"
                inputMode="tel"
                maxLength={16}
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                className="h-[44px] w-full rounded-[10px] border border-[#D9E1D4] px-3 text-[13.5px]"
              />
            </label>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={cancelFarmerEdit}
                className="h-[44px] rounded-[8px] border border-[#D9E1D4] px-4 text-[13px] font-medium text-primary disabled:opacity-60"
              >
                {tx.cancel}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-[44px] rounded-[8px] bg-[#183928] px-4 text-[13px] font-medium text-white disabled:opacity-60"
              >
                {saving ? tx.saving : tx.saveChanges}
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}
    </MobileShell>
  );
}
