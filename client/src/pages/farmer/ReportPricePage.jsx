import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatINR } from '../../utils/format';
import {
  loadCropReference,
  loadReportDashboard,
  submitPriceReport,
  voteNearbyReport,
} from './reportService';
import { getMandiTraders } from './prices/tradersService';

const COPY = {
  en: {
    farmerDashboard: 'Farmer Dashboard',
    page: 'Report Mandi Price',
    title: "Report Today's Mandi Price",
    subtitle: 'Share real mandi rates with proof to keep pricing transparent and earn Trust Points',
    submitNew: 'Submit New Rate',
    crop: 'Crop',
    grade: 'Quality Grade',
    grades: ['Grade A • Dry', 'FAQ / Standard', 'High Moisture'],
    mandi: 'Mandi',
    loadingTraders: 'Loading registered traders…',
    noAvailableTraders: 'No registered traders with active offers for this crop and mandi.',
    traderLoadFailed: 'Registered traders could not be loaded.',
    gpsMatched: 'GPS Matched • Inside Mandi',
    verifyGps: 'Verify GPS',
    gpsOutside: 'Outside mandi area',
    gpsUnavailable: 'Location unavailable',
    trader: 'Trader / Shop (Optional)',
    traderPlaceholder: 'Select a registered trader / shop (optional)',
    price: 'Price per Quintal',
    quantity: 'Quantity Sold',
    quantityPlaceholder: '20 quintals',
    todayAverage: 'Today avg',
    officialMsp: 'Official MSP',
    officialAverage: 'Official Agmarknet Avg',
    priceWarning: 'This rate differs from today’s average by more than 25%. Please double-check it.',
    uploadTitle: 'Upload Mandi Parchi / Bill Photo (Proof)',
    uploadHint: 'Upload receipt, weight slip, or payment slip to verify your rate.',
    uploadButton: 'Choose receipt or bill photo',
    fileAttached: 'Attached • ready for verification',
    trustPoints: '+25 Trust Points',
    remove: 'Remove',
    submit: 'Submit Verified Rate',
    submitting: 'Submitting…',
    trustScore: 'Your Trust Score',
    trustedValidator: 'Trusted Validator',
    verifiedReports: 'Verified Reports',
    accuracy: 'Accuracy Rate',
    untilLevel: 'pts until Level 4 Validator (Bonus rewards)',
    levelReached: 'Level 4 Validator reached',
    verifyNearby: 'Verify Nearby Reports (+5 pts)',
    nearbySubtitle: 'Confirm rates reported by nearby farmers',
    confirm: 'Confirm',
    flag: 'Flag',
    receiptAttached: 'Receipt attached',
    sampleReports: 'Sample reports',
    caughtUp: 'All caught up! No pending nearby reports',
    recentReports: 'My Recent Price Reports',
    viewAll: 'View All Reports',
    showRecent: 'Show Recent',
    date: 'Date',
    cropColumn: 'Crop',
    mandiTrader: 'Mandi & Trader',
    rate: 'Rate',
    peerVotes: 'Peer Votes',
    status: 'Status',
    verified: 'Verified',
    pending: 'Pending',
    flagged: 'Flagged',
    allReportsSample: 'Illustrative sample reports are shown until your live report history is available.',
    noCrops: 'No crops are available right now.',
    noMandis: 'No mandis are available right now.',
    locationPermission: 'Allow location access to check whether you are inside the selected mandi.',
    locationFailed: 'Could not verify your location. You can still submit the report.',
    locationDenied: 'Location permission was denied. Allow location access in your browser and try again.',
    locationUnavailable: 'Your current location could not be determined. Check your device location settings and try again.',
    locationTimeout: 'Location check timed out. Please try again.',
    mandiLocationUnavailable: 'The selected mandi does not have valid GPS coordinates.',
    submittedLocal: 'Saved on this device; live verification is unavailable for this report.',
    submittedApi: 'Your rate was submitted for verification.',
    voteSaved: 'Your vote was saved locally because live peer voting is unavailable.',
    voteSuccess: 'Thanks for helping verify nearby rates.',
    flaggedSuccess: 'Report flagged for review. Thank you.',
    receiptPreview: 'Receipt Preview',
    sampleReceipt: 'Sample receipt preview',
    sampleReceiptText: 'Receipt proof is attached to this sample report.',
    close: 'Close',
  },
  hi: {
    farmerDashboard: 'किसान डैशबोर्ड',
    page: 'मंडी भाव रिपोर्ट',
    title: 'आज का मंडी भाव रिपोर्ट करें',
    subtitle: 'पारदर्शी भाव साझा करें, प्रमाण जोड़ें और भरोसा अंक कमाएं',
    submitNew: 'नया भाव जमा करें',
    crop: 'फसल',
    grade: 'गुणवत्ता श्रेणी',
    grades: ['ग्रेड A • सूखा', 'FAQ / सामान्य', 'अधिक नमी'],
    mandi: 'मंडी',
    loadingTraders: 'पंजीकृत व्यापारी लोड हो रहे हैं…',
    noAvailableTraders: 'इस फसल और मंडी के लिए सक्रिय ऑफ़र वाले पंजीकृत व्यापारी नहीं हैं।',
    traderLoadFailed: 'पंजीकृत व्यापारियों की सूची लोड नहीं हो सकी।',
    gpsMatched: 'GPS मिलान • मंडी के अंदर',
    verifyGps: 'GPS जांचें',
    gpsOutside: 'मंडी क्षेत्र से बाहर',
    gpsUnavailable: 'स्थान उपलब्ध नहीं',
    trader: 'व्यापारी / दुकान (वैकल्पिक)',
    traderPlaceholder: 'पंजीकृत व्यापारी / दुकान चुनें (वैकल्पिक)',
    price: 'प्रति क्विंटल भाव',
    quantity: 'बेची गई मात्रा',
    quantityPlaceholder: '20 क्विंटल',
    todayAverage: 'आज का औसत',
    officialMsp: 'सरकारी MSP',
    officialAverage: 'आधिकारिक Agmarknet औसत',
    priceWarning: 'यह भाव आज के औसत से 25% से अधिक अलग है। कृपया जांच लें।',
    uploadTitle: 'मंडी पर्ची / बिल की फोटो जोड़ें',
    uploadHint: 'भाव सत्यापित करने के लिए रसीद, तौल पर्ची या भुगतान पर्ची जोड़ें।',
    uploadButton: 'रसीद या बिल चुनें',
    fileAttached: 'जुड़ी • सत्यापन के लिए तैयार',
    trustPoints: '+25 भरोसा अंक',
    remove: 'हटाएं',
    submit: 'सत्यापित भाव जमा करें',
    submitting: 'जमा हो रहा है…',
    trustScore: 'आपका भरोसा स्कोर',
    trustedValidator: 'विश्वसनीय सत्यापक',
    verifiedReports: 'सत्यापित रिपोर्ट',
    accuracy: 'सटीकता दर',
    untilLevel: 'अंक और चाहिए: स्तर 4 सत्यापक (बोनस पुरस्कार)',
    levelReached: 'स्तर 4 सत्यापक पूरा हुआ',
    verifyNearby: 'पास की रिपोर्ट सत्यापित करें (+5 अंक)',
    nearbySubtitle: 'पास के किसानों के भाव की पुष्टि करें',
    confirm: 'पुष्टि',
    flag: 'फ्लैग',
    receiptAttached: 'रसीद जुड़ी है',
    sampleReports: 'नमूना रिपोर्ट',
    caughtUp: 'सब अपडेट है! पास में कोई लंबित रिपोर्ट नहीं',
    recentReports: 'मेरी हाल की भाव रिपोर्ट',
    viewAll: 'सभी रिपोर्ट देखें',
    showRecent: 'हाल की रिपोर्ट',
    date: 'तारीख',
    cropColumn: 'फसल',
    mandiTrader: 'मंडी और व्यापारी',
    rate: 'भाव',
    peerVotes: 'किसान वोट',
    status: 'स्थिति',
    verified: 'सत्यापित',
    pending: 'लंबित',
    flagged: 'फ्लैग की गई',
    allReportsSample: 'लाइव रिपोर्ट इतिहास उपलब्ध होने तक उदाहरण रिपोर्ट दिखाई जा रही हैं।',
    noCrops: 'अभी कोई फसल उपलब्ध नहीं है।',
    noMandis: 'अभी कोई मंडी उपलब्ध नहीं है।',
    locationPermission: 'चुनी हुई मंडी के अंदर होने की जांच के लिए स्थान की अनुमति दें।',
    locationFailed: 'स्थान की जांच नहीं हो सकी। आप फिर भी रिपोर्ट जमा कर सकते हैं।',
    locationDenied: 'स्थान की अनुमति नहीं मिली। ब्राउज़र में स्थान की अनुमति दें और फिर से प्रयास करें।',
    locationUnavailable: 'आपका वर्तमान स्थान नहीं मिल सका। डिवाइस की स्थान सेटिंग जांचें और फिर से प्रयास करें।',
    locationTimeout: 'स्थान जांचने में समय समाप्त हुआ। कृपया फिर से प्रयास करें।',
    mandiLocationUnavailable: 'चुनी हुई मंडी के GPS निर्देशांक उपलब्ध नहीं हैं।',
    submittedLocal: 'लाइव सत्यापन उपलब्ध न होने से रिपोर्ट इस डिवाइस पर सेव हुई।',
    submittedApi: 'आपका भाव सत्यापन के लिए जमा हो गया है।',
    voteSaved: 'लाइव वोटिंग उपलब्ध नहीं थी, इसलिए आपका वोट डिवाइस पर सेव हुआ।',
    voteSuccess: 'पास के भाव की पुष्टि में मदद के लिए धन्यवाद।',
    flaggedSuccess: 'रिपोर्ट समीक्षा के लिए फ्लैग हुई। धन्यवाद।',
    receiptPreview: 'रसीद पूर्वावलोकन',
    sampleReceipt: 'नमूना रसीद पूर्वावलोकन',
    sampleReceiptText: 'इस उदाहरण रिपोर्ट के साथ रसीद प्रमाण जुड़ा है।',
    close: 'बंद करें',
  },
};

function cropLabel(crop, lang) {
  if (!crop) return '';
  if (lang === 'hi') return `${crop.name_hi || crop.name_en} (${crop.name_en || crop.name_hi})`;
  if (crop.slug === 'wheat') return 'Wheat (Gehu)';
  if (crop.slug === 'rice') return 'Paddy (Dhaan)';
  if (crop.slug === 'mustard') return 'Mustard (Sarso)';
  return crop.name_en || crop.slug;
}

function dateLabel(date, lang) {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return '—';
  return new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

function distanceKm(first, second) {
  const [firstLat, firstLng, secondLat, secondLng] = [first?.lat, first?.lng, second?.lat, second?.lng].map(Number);
  if (![firstLat, firstLng, secondLat, secondLng].every(Number.isFinite)) return null;
  const radians = (value) => (value * Math.PI) / 180;
  const deltaLat = radians(secondLat - firstLat);
  const deltaLng = radians(secondLng - firstLng);
  const value =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(radians(firstLat)) * Math.cos(radians(secondLat)) * Math.sin(deltaLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

function ReportStatus({ report, copy }) {
  const isVerified = report.status === 'verified';
  const isFlagged = ['flagged', 'rejected'].includes(report.status);
  const className = isVerified
    ? 'bg-sprout text-leaf'
    : isFlagged
      ? 'bg-red-50 text-red-700'
      : 'bg-[#D49B35]/15 text-[#895D12]';
  const label = isVerified ? copy.verified : isFlagged ? copy.flagged : copy.pending;
  const votes = report.peerVotes || 0;
  const voteLabel = isVerified ? `${votes} votes` : `${Math.max(1, votes)}/3 votes`;
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${className}`}>
      <Icon name={isVerified ? 'check_circle' : isFlagged ? 'flag' : 'schedule'} className="text-[13px]" />
      {label} · {voteLabel}
    </span>
  );
}

function ReceiptModal({ report, copy, onClose }) {
  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  const receiptUrl = report.receiptUrl;
  const isImage = /\.(png|jpe?g|webp)(\?|$)/i.test(receiptUrl || '');
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#10251B]/55 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="receipt-preview-title"
        className="w-full max-w-lg rounded-[20px] border border-primary/10 bg-white p-4 shadow-xl sm:p-5"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="receipt-preview-title" className="font-headline text-lg font-semibold text-primary">
            {copy.receiptPreview}
          </h2>
          <button type="button" onClick={onClose} aria-label={copy.close} className="grid h-9 w-9 place-items-center rounded-full text-on-surface-variant hover:bg-surface-container-low">
            <Icon name="close" />
          </button>
        </div>
        {receiptUrl ? (
          isImage ? (
            <img src={receiptUrl} alt={copy.receiptPreview} className="max-h-[65vh] w-full rounded-xl object-contain" />
          ) : (
            <div className="rounded-xl border border-primary/10 bg-surface-container-low p-5 text-center">
              <Icon name="receipt_long" className="text-[36px] text-leaf" />
              <p className="mt-2 text-sm text-primary">{report.receipt_name || copy.receiptAttached}</p>
              <a href={receiptUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex rounded-full bg-primary px-4 py-2 text-sm font-semibold text-on-primary">
                {copy.receiptPreview}
              </a>
            </div>
          )
        ) : (
          <div className="rounded-xl border border-dashed border-primary/20 bg-[#FBFAF5] p-5">
            <div className="rounded-lg border border-[#E8E3D8] bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between border-b border-dashed border-primary/15 pb-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-leaf">{copy.sampleReceipt}</p>
                  <p className="mt-1 font-headline text-base font-semibold text-primary">{report.mandiName}</p>
                </div>
                <Icon name="receipt_long" className="text-[26px] text-[#D49B35]" />
              </div>
              <p className="mt-3 text-sm text-on-surface-variant">{report.cropName}</p>
              <p className="mt-1 font-headline text-2xl font-semibold text-primary">{formatINR(report.pricePerQ)} / q</p>
              <p className="mt-3 text-xs text-on-surface-variant">{copy.sampleReceiptText}</p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export function ReportPricePage() {
  const [searchParams] = useSearchParams();
  const { lang, t } = useLanguage();
  const { user } = useAuth();
  const copy = COPY[lang] || COPY.en;
  const fileRef = useRef(null);
  const [dashboard, setDashboard] = useState({
    crops: [],
    mandis: [],
    apiCropSlugs: [],
    apiMandiSlugs: [],
    reports: [],
    nearbyReports: [],
    trustScore: Number(user?.trust_score ?? 60),
    verifiedCount: 0,
    accuracy: 0,
    demoNearby: false,
    warnings: [],
  });
  const [loading, setLoading] = useState(true);
  const [cropSlug, setCropSlug] = useState(searchParams.get('crop') || '');
  const [mandiSlug, setMandiSlug] = useState('');
  const [grade, setGrade] = useState('A');
  const [pricePerQ, setPricePerQ] = useState('');
  const [quantityQ, setQuantityQ] = useState('20');
  const [registeredTraders, setRegisteredTraders] = useState([]);
  const [registeredTradersLoading, setRegisteredTradersLoading] = useState(false);
  const [registeredTradersError, setRegisteredTradersError] = useState('');
  const [selectedTraderId, setSelectedTraderId] = useState('');
  const [receiptFile, setReceiptFile] = useState(null);
  const [reference, setReference] = useState({ average: 0, official: 0, msp: null, source: 'loading' });
  const [gps, setGps] = useState({ lat: null, lng: null, status: 'idle', distance: null });
  const [checkingGps, setCheckingGps] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [votingIds, setVotingIds] = useState([]);
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState('');
  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [showAllReports, setShowAllReports] = useState(false);

  const crops = dashboard.crops;
  const mandis = dashboard.mandis;
  const selectedCrop = crops.find((crop) => crop.slug === cropSlug);
  const selectedMandi = mandis.find((mandi) => mandi.slug === mandiSlug);
  const selectedTrader = registeredTraders.find((trader) => trader.traderId === selectedTraderId);
  const traderShop = selectedTrader?.name || '';
  const priceValue = Number(pricePerQ);
  const priceDeviation = reference.average > 0 && priceValue > 0 &&
    Math.abs(priceValue - reference.average) / reference.average > 0.25;
  const reports = dashboard.reports;
  const visibleReports = showAllReports ? reports : reports.slice(0, 3);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const canAccessQueue =
      user?.role === 'verifier' ||
      (user?.role !== 'admin' && Number(user?.trust_score || 0) >= 80) ||
      (user?.role === 'trader' && Number(user?.trust_score || 0) >= 65);
    loadReportDashboard(user?.id, user?.trust_score ?? 60, lang, { canAccessQueue })
      .then((data) => {
        if (!active) return;
        setDashboard(data);
        setCropSlug((current) => data.crops.some((crop) => crop.slug === current)
          ? current
          : data.crops.find((crop) => crop.slug === searchParams.get('crop'))?.slug || data.crops[0]?.slug || '');
        setMandiSlug((current) => data.mandis.some((mandi) => mandi.slug === current)
          ? current
          : data.mandis.find((mandi) => mandi.slug === 'lucknow' && data.apiMandiSlugs.includes(mandi.slug))?.slug ||
            data.mandis.find((mandi) => data.apiMandiSlugs.includes(mandi.slug))?.slug ||
            data.mandis[0]?.slug || '');
      })
      .catch((error) => {
        if (active) setFormError(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id, user?.role, user?.trust_score, lang, searchParams]);

  useEffect(() => {
    let active = true;
    if (!cropSlug) return undefined;
    loadCropReference(cropSlug)
      .then((result) => {
        if (active) setReference(result);
      })
      .catch(() => {
        if (active) setReference({ average: 0, official: 0, msp: null, source: 'unavailable' });
      });
    return () => {
      active = false;
    };
  }, [cropSlug]);

  useEffect(() => {
    let active = true;
    setRegisteredTraders([]);
    setSelectedTraderId('');
    setRegisteredTradersError('');
    if (!selectedCrop || !selectedMandi) {
      setRegisteredTradersLoading(false);
      return undefined;
    }

    setRegisteredTradersLoading(true);
    getMandiTraders({ mandiId: selectedMandi.slug, crop: selectedCrop.slug })
      .then((result) => {
        if (!active) return;
        const tradersById = new Map();
        (result.traders || []).forEach((trader) => {
          if (trader.traderId && !tradersById.has(trader.traderId)) {
            tradersById.set(trader.traderId, trader);
          }
        });
        setRegisteredTraders([...tradersById.values()]);
      })
      .catch((error) => {
        if (active) setRegisteredTradersError(error.message || copy.traderLoadFailed);
      })
      .finally(() => {
        if (active) setRegisteredTradersLoading(false);
      });

    return () => {
      active = false;
    };
  }, [cropSlug, mandiSlug]);

  useEffect(() => {
    if (!toast) return undefined;
    const timeout = window.setTimeout(() => setToast(''), 4500);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const handleMandiChange = (nextSlug) => {
    setMandiSlug(nextSlug);
    setGps({ lat: null, lng: null, status: 'idle', distance: null });
  };

  const verifyGps = () => {
    if (!navigator.geolocation) {
      setGps((current) => ({ ...current, status: 'unavailable' }));
      setToast(copy.locationFailed);
      return;
    }
    if (!selectedMandi) return;
    setCheckingGps(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          lat: Number(position.coords.latitude.toFixed(5)),
          lng: Number(position.coords.longitude.toFixed(5)),
        };
        const distance = distanceKm(coords, selectedMandi);
        if (distance === null) {
          setGps({ ...coords, status: 'unavailable', distance: null });
          setCheckingGps(false);
          setToast(copy.mandiLocationUnavailable);
          return;
        }
        const isInside = distance !== null && distance <= 5;
        setGps({ ...coords, status: isInside ? 'matched' : 'outside', distance });
        setCheckingGps(false);
        setToast(isInside ? copy.gpsMatched : `${copy.gpsOutside}${distance !== null ? ` (${distance.toFixed(1)} km)` : ''}`);
      },
      (error) => {
        setGps((current) => ({ ...current, status: 'unavailable' }));
        setCheckingGps(false);
        const message = error.code === 1
          ? copy.locationDenied
          : error.code === 2
            ? copy.locationUnavailable
            : error.code === 3
              ? copy.locationTimeout
              : copy.locationFailed;
        setToast(message);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const supported = file.type.startsWith('image/') || file.type === 'application/pdf';
    if (!supported) {
      setFormError(lang === 'hi' ? 'कृपया इमेज या PDF फाइल चुनें।' : 'Choose an image or PDF file.');
      event.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError(lang === 'hi' ? 'रसीद की फाइल 5 MB या कम होनी चाहिए।' : 'Receipt file must be 5 MB or smaller.');
      event.target.value = '';
      return;
    }
    setFormError('');
    setReceiptFile(file);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    if (!selectedCrop || !selectedMandi || !priceValue || priceValue <= 0 || !Number(quantityQ) || Number(quantityQ) <= 0) {
      setFormError(lang === 'hi'
        ? 'फसल, मंडी, सही भाव और मात्रा भरना ज़रूरी है।'
        : 'Crop, mandi, a valid price, and quantity are required.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await submitPriceReport({
        userId: user?.id,
        baseScore: user?.trust_score ?? 60,
        currentScore: dashboard.trustScore,
        crop: selectedCrop,
        mandi: selectedMandi,
        grade,
        pricePerQ: priceValue,
        quantityQ: Number(quantityQ),
        traderShop,
        apiCropSlugs: dashboard.apiCropSlugs,
        apiMandiSlugs: dashboard.apiMandiSlugs,
        gps: {
          lat: gps.lat,
          lng: gps.lng,
          label: gps.status === 'matched'
            ? `${selectedMandi.gate_label || selectedMandi.name} • GPS matched`
            : selectedMandi.gate_label || selectedMandi.name,
        },
        receiptFile,
      });
      setDashboard((current) => ({
        ...current,
        trustScore: result.trustScore,
        reports: [result.report, ...current.reports.filter((report) => report.id !== result.report.id)],
      }));
      if (result.storageError) setFormError(result.storageError);
      setToast(result.message || copy.submittedApi);
      setPricePerQ('');
      setQuantityQ('20');
      setSelectedTraderId('');
      setGrade('A');
      setReceiptFile(null);
      setGps({ lat: null, lng: null, status: 'idle', distance: null });
      if (fileRef.current) fileRef.current.value = '';
    } catch (error) {
      setFormError(error.message || (lang === 'hi' ? 'रिपोर्ट सेव नहीं हो सकी।' : 'Could not save your report.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVote = async (report, action) => {
    if (votingIds.includes(report.id)) return;
    setVotingIds((current) => [...current, report.id]);
    try {
      const result = await voteNearbyReport({
        userId: user?.id,
        reportId: report.id,
        action,
        currentScore: dashboard.trustScore,
      });
      setDashboard((current) => ({
        ...current,
        trustScore: result.trustScore,
        nearbyReports: current.nearbyReports.filter((item) => item.id !== report.id),
      }));
      setToast(result.mode === 'local'
        ? `${copy.voteSaved} +5 pts`
        : action === 'confirm' ? copy.voteSuccess : copy.flaggedSuccess);
    } catch (error) {
      setFormError(error.message || (lang === 'hi' ? 'आपका वोट सेव नहीं हो सका।' : 'Could not save your vote.'));
    } finally {
      setVotingIds((current) => current.filter((id) => id !== report.id));
    }
  };

  const reportsAreSamples = useMemo(() => reports.some((report) => report.source === 'demo'), [reports]);
  const gpsLabel = gps.status === 'matched'
    ? copy.gpsMatched
    : gps.status === 'outside'
      ? `${copy.gpsOutside}${gps.distance !== null ? ` · ${gps.distance.toFixed(1)} km` : ''}`
      : gps.status === 'unavailable'
        ? copy.gpsUnavailable
        : copy.verifyGps;

  return (
    <MobileShell wide>
      <div className="mx-auto flex max-w-[1280px] flex-col gap-4 lg:gap-5">
        <header>
          <div className="mb-2 inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-full border border-primary/10 bg-white/80 px-3 py-1.5 text-[11px] text-on-surface-variant shadow-card-soft">
            <Icon name="eco" className="text-[14px] text-leaf" />
            <Link to="/farmer" className="hover:text-primary">{copy.farmerDashboard}</Link>
            <Icon name="chevron_right" className="text-[14px]" />
            <span className="font-medium text-primary">{copy.page}</span>
          </div>
          <h1 className="font-headline text-[25px] font-semibold leading-tight text-primary sm:text-[30px]">
            {copy.title || t.reportPrice}
          </h1>
          <p className="mt-1 max-w-3xl font-body text-[13px] text-on-surface-variant">
            {copy.subtitle || t.reportSubtitle}
          </p>
        </header>

        {(dashboard.warnings.length > 0 || formError) && (
          <div role="alert" className="rounded-xl border border-[#D49B35]/25 bg-[#D49B35]/10 px-3.5 py-2.5 text-sm text-[#704B0C]">
            {formError || dashboard.warnings.join(' ')}
          </div>
        )}

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.9fr)] lg:gap-5">
          <form onSubmit={handleSubmit}>
            <section className="soft-surface-card flex flex-col gap-4 rounded-[20px] p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <h2 className="font-headline text-[17px] font-semibold text-primary">{copy.submitNew}</h2>
                <span className="grid h-6 w-6 place-items-center rounded-full bg-sprout text-leaf">
                  <Icon name="verified_user" className="text-[15px]" />
                </span>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[12px] font-semibold text-primary">{copy.crop}</span>
                <select
                  required
                  value={cropSlug}
                  onChange={(event) => setCropSlug(event.target.value)}
                  disabled={!crops.length}
                  className="min-h-11 rounded-[11px] border border-primary/15 bg-white px-3 text-[13px] text-primary focus:border-leaf focus:ring-2 focus:ring-leaf/20"
                >
                  {crops.map((crop) => (
                    <option key={crop.slug} value={crop.slug}>{cropLabel(crop, lang)}</option>
                  ))}
                </select>
                {!crops.length && <span className="text-[11px] text-on-surface-variant">{copy.noCrops}</span>}
              </label>

              <fieldset className="flex flex-col gap-1.5">
                <legend className="mb-1 font-label text-[12px] font-semibold text-primary">{copy.grade}</legend>
                <div className="grid grid-cols-3 gap-2">
                  {['A', 'B', 'C'].map((value, index) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={grade === value}
                      onClick={() => setGrade(value)}
                      className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-[10px] border px-2.5 text-[11px] font-medium transition-colors sm:text-[12px] ${
                        grade === value
                          ? 'border-primary bg-primary text-on-primary'
                          : 'border-primary/15 bg-white text-primary hover:bg-sprout/50'
                      }`}
                    >
                      {grade === value && <Icon name="check_circle" filled className="text-[15px]" />}
                      {copy.grades[index]}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="report-mandi" className="font-label text-[12px] font-semibold text-primary">{copy.mandi}</label>
                <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                  <select
                    id="report-mandi"
                    required
                    value={mandiSlug}
                    onChange={(event) => handleMandiChange(event.target.value)}
                    disabled={!mandis.length}
                    className="min-h-11 min-w-0 rounded-[11px] border border-primary/15 bg-white px-3 text-[13px] text-primary focus:border-leaf focus:ring-2 focus:ring-leaf/20"
                  >
                    {mandis.map((mandi) => (
                      <option key={mandi.slug} value={mandi.slug}>
                        {mandi.name}{mandi.default_distance_km ? ` · ${mandi.default_distance_km} km` : ''}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={verifyGps}
                    disabled={!selectedMandi || checkingGps}
                    className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border px-3 text-[10px] font-semibold transition-colors disabled:opacity-60 ${
                      gps.status === 'matched'
                        ? 'border-leaf/20 bg-sprout text-leaf'
                        : gps.status === 'outside'
                          ? 'border-[#D49B35]/30 bg-[#D49B35]/10 text-[#895D12]'
                          : 'border-primary/15 bg-white text-primary hover:bg-surface-container-low'
                    }`}
                  >
                    <Icon name={gps.status === 'matched' ? 'check_circle' : 'my_location'} className="text-[14px]" />
                    {checkingGps ? '…' : gpsLabel}
                  </button>
                </div>
                {!selectedMandi && <span className="text-[11px] text-on-surface-variant">{copy.noMandis}</span>}
                <p className="text-[10px] text-on-surface-variant">{copy.locationPermission}</p>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[12px] font-semibold text-primary">{copy.trader}</span>
                <select
                  value={selectedTraderId}
                  onChange={(event) => setSelectedTraderId(event.target.value)}
                  disabled={registeredTradersLoading || !registeredTraders.length}
                  className="min-h-11 rounded-[11px] border border-primary/15 bg-white px-3 text-[13px] text-primary placeholder:text-on-surface-variant/70 focus:border-leaf focus:ring-2 focus:ring-leaf/20"
                >
                  <option value="">
                    {registeredTradersLoading ? copy.loadingTraders : copy.traderPlaceholder}
                  </option>
                  {registeredTraders.map((trader) => (
                    <option key={trader.traderId} value={trader.traderId}>
                      {trader.name}
                    </option>
                  ))}
                </select>
                {registeredTradersError ? (
                  <span className="text-[11px] text-[#841C13]" role="alert">
                    {copy.traderLoadFailed} {registeredTradersError}
                  </span>
                ) : !registeredTradersLoading && registeredTraders.length === 0 ? (
                  <span className="text-[11px] text-on-surface-variant">{copy.noAvailableTraders}</span>
                ) : null}
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex min-w-0 flex-col gap-1.5">
                  <span className="font-label text-[12px] font-semibold text-primary">{copy.price}</span>
                  <span className={`flex min-h-11 items-center rounded-[10px] border bg-white px-3 focus-within:ring-2 ${
                    priceDeviation ? 'border-[#D49B35]/50 focus-within:ring-[#D49B35]/20' : 'border-primary/15 focus-within:border-leaf focus-within:ring-leaf/20'
                  }`}>
                    <span className="mr-2 text-[13px] text-on-surface-variant">₹</span>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      required
                      value={pricePerQ}
                      onChange={(event) => setPricePerQ(event.target.value)}
                      className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[14px] font-medium tabular-nums text-primary focus:ring-0"
                    />
                    <span className="ml-2 text-[12px] text-on-surface-variant">/ q</span>
                  </span>
                  <span className="text-[10px] leading-4 text-on-surface-variant">
                    {reference.average > 0 ? `${copy.todayAverage}: ${formatINR(reference.average)}` : `${copy.todayAverage}: —`}
                    {(reference.msp || reference.official > 0) && ' · '}
                    {reference.msp
                      ? `${copy.officialMsp}: ${formatINR(reference.msp)}`
                      : reference.official > 0
                        ? `${copy.officialAverage}: ${formatINR(reference.official)}`
                        : ''}
                  </span>
                  {priceDeviation && (
                    <span className="inline-flex items-start gap-1 rounded-lg bg-[#D49B35]/10 px-2 py-1 text-[10px] leading-4 text-[#895D12]">
                      <Icon name="warning" className="mt-0.5 shrink-0 text-[13px]" />
                      {copy.priceWarning}
                    </span>
                  )}
                </label>

                <label className="flex min-w-0 flex-col gap-1.5">
                  <span className="font-label text-[12px] font-semibold text-primary">{copy.quantity}</span>
                  <span className="flex min-h-11 items-center rounded-[10px] border border-primary/15 bg-white px-3 focus-within:border-leaf focus-within:ring-2 focus-within:ring-leaf/20">
                    <input
                      type="number"
                      min="1"
                      step="0.1"
                      required
                      value={quantityQ}
                      onChange={(event) => setQuantityQ(event.target.value)}
                      className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[14px] font-medium tabular-nums text-primary focus:ring-0"
                    />
                    <span className="ml-2 whitespace-nowrap text-[11px] text-on-surface-variant">{copy.quantityPlaceholder.replace(/^\d+\s*/, '')}</span>
                  </span>
                </label>
              </div>

              <div className="rounded-[13px] border border-dashed border-primary/20 bg-[#FBFAF5] p-3 sm:p-3.5">
                <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2">
                    <Icon name="photo_camera" className="mt-0.5 shrink-0 text-[19px] text-leaf" />
                    <div className="min-w-0">
                      <h3 className="text-[12px] font-semibold text-primary">{copy.uploadTitle}</h3>
                      <p className="mt-0.5 text-[10px] leading-4 text-on-surface-variant">{copy.uploadHint}</p>
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#D49B35]/15 px-2.5 py-1 text-[10px] font-semibold text-[#895D12]">
                    <span aria-hidden="true">★</span> {copy.trustPoints}
                  </span>
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={handleFileChange}
                  className="sr-only"
                  aria-label={copy.uploadButton}
                />
                {receiptFile ? (
                  <div className="flex min-w-0 items-center justify-between gap-2 rounded-full border border-leaf/20 bg-white px-3 py-2">
                    <span className="flex min-w-0 items-center gap-1.5 text-[10px] text-primary">
                      <Icon name="description" className="shrink-0 text-[14px] text-leaf" />
                      <span className="truncate">{receiptFile.name}</span>
                      <span className="shrink-0 text-leaf">· {copy.fileAttached} ✓</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setReceiptFile(null);
                        if (fileRef.current) fileRef.current.value = '';
                      }}
                      aria-label={copy.remove}
                      className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-on-surface-variant hover:bg-surface-container-low"
                    >
                      <Icon name="close" className="text-[15px]" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex min-h-10 w-full items-center justify-center gap-2 rounded-[10px] border border-primary/10 bg-white px-3 text-[11px] font-medium text-primary transition hover:border-leaf hover:bg-sprout/30"
                  >
                    <Icon name="upload_file" className="text-[16px] text-leaf" />
                    {copy.uploadButton}
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting || loading || !selectedCrop || !selectedMandi}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-primary px-5 text-[13px] font-semibold text-on-primary shadow-sm transition hover:bg-primary-container disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Icon name={submitting ? 'hourglass_top' : 'check_circle'} className="text-[17px]" />
                {submitting ? copy.submitting : `${copy.submit} →`}
              </button>
            </section>
          </form>

          <aside className="flex flex-col gap-4">
            <section className="soft-surface-card rounded-[18px] p-4 sm:p-5">
              <h2 className="font-headline text-[15px] font-semibold text-primary">{copy.trustScore}</h2>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                <p className="font-display text-[32px] font-bold leading-none text-primary tabular-nums">
                  {dashboard.trustScore}<span className="ml-1 text-[16px] font-medium text-on-surface-variant">/ 100</span>
                </p>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#D49B35]/15 px-2.5 py-1 text-[10px] font-semibold text-[#895D12]">
                  <span aria-hidden="true">★</span>{' '}
                  {user?.role === 'verifier' || dashboard.trustScore >= 80
                    ? copy.trustedValidator
                    : lang === 'hi'
                      ? 'समुदाय सदस्य'
                      : 'Community Member'}
                </span>
              </div>
              <p className="mt-2 text-[10px] text-on-surface-variant">
                {dashboard.verifiedCount} {copy.verifiedReports} · {dashboard.accuracy}% {copy.accuracy}
              </p>
              <div
                className="mt-3 h-2 overflow-hidden rounded-full bg-[#E8E8E0]"
                role="progressbar"
                aria-label={copy.trustScore}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={dashboard.trustScore}
              >
                <div className="h-full rounded-full bg-leaf transition-[width] duration-500" style={{ width: `${dashboard.trustScore}%` }} />
              </div>
              <p className="mt-2 text-[10px] text-on-surface-variant">
                {100 - dashboard.trustScore > 0 ? `+${100 - dashboard.trustScore} ${copy.untilLevel}` : copy.levelReached}
              </p>
            </section>

            <section className="soft-surface-card rounded-[18px] p-4 sm:p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-headline text-[15px] font-semibold text-primary">{copy.verifyNearby}</h2>
                  <p className="mt-1 text-[10px] leading-4 text-on-surface-variant">{copy.nearbySubtitle}</p>
                </div>
                {dashboard.demoNearby && (
                  <span className="shrink-0 rounded-full bg-[#D49B35]/10 px-2 py-1 text-[9px] font-medium text-[#895D12]">{copy.sampleReports}</span>
                )}
              </div>
              {dashboard.nearbyReports.length ? (
                <ul className="mt-2 divide-y divide-primary/10">
                  {dashboard.nearbyReports.map((report) => (
                    <li key={report.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 py-3 first:pt-2 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate text-[11px] font-semibold text-primary">
                          {report.cropName || cropLabel(crops.find((crop) => crop.slug === report.cropSlug), lang)} · {formatINR(report.pricePerQ)} / q
                        </p>
                        <p className="mt-0.5 truncate text-[10px] text-on-surface-variant">{report.mandiName}</p>
                        {report.receiptAttached && (
                          <button
                            type="button"
                            onClick={() => setSelectedReceipt(report)}
                            className="mt-1 inline-flex items-center gap-1 text-[9px] text-on-surface-variant underline decoration-dotted underline-offset-2 hover:text-primary"
                          >
                            <Icon name="receipt_long" className="text-[12px]" />
                            {copy.receiptAttached}
                          </button>
                        )}
                      </div>
                      <div className="flex flex-col items-stretch gap-1">
                        <button
                          type="button"
                          onClick={() => handleVote(report, 'confirm')}
                          disabled={votingIds.includes(report.id)}
                          className="inline-flex min-h-7 items-center justify-center gap-1 rounded-md bg-primary px-2.5 text-[9px] font-semibold text-on-primary hover:bg-primary-container disabled:opacity-60"
                        >
                          <Icon name="check" className="text-[12px]" /> {copy.confirm}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVote(report, 'flag')}
                          disabled={votingIds.includes(report.id)}
                          className="inline-flex min-h-7 items-center justify-center gap-1 rounded-md border border-primary/15 bg-white px-2.5 text-[9px] font-medium text-on-surface-variant hover:border-red-300 hover:text-red-700 disabled:opacity-60"
                        >
                          <Icon name="close" className="text-[12px]" /> {copy.flag}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-4 rounded-xl bg-sprout/50 px-3 py-4 text-center text-[11px] font-medium text-leaf">
                  <Icon name="task_alt" className="mb-1 text-[19px]" />
                  <p>{copy.caughtUp}</p>
                </div>
              )}
            </section>
          </aside>
        </div>

        <section className="soft-surface-card overflow-hidden rounded-[18px]">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 sm:px-5">
            <h2 className="font-headline text-[15px] font-semibold text-primary">{copy.recentReports}</h2>
            <button
              type="button"
              onClick={() => setShowAllReports((current) => !current)}
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-leaf hover:text-primary"
              aria-expanded={showAllReports}
            >
              {showAllReports ? copy.showRecent : copy.viewAll}
              <Icon name={showAllReports ? 'expand_less' : 'arrow_forward'} className="text-[14px]" />
            </button>
          </div>
          <div className="space-y-2 px-3 pb-3 sm:hidden">
            {visibleReports.map((report) => (
              <article
                key={report.id}
                className="rounded-[13px] border border-primary/10 bg-white p-3"
              >
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-[10px] font-medium text-on-surface-variant">
                    {dateLabel(report.createdAt, lang)}
                  </span>
                  <ReportStatus report={report} copy={copy} />
                </div>
                <div className="mt-2 border-t border-primary/10 pt-2">
                  <p className="flex min-w-0 items-center gap-1.5 text-[12px] font-semibold text-primary">
                    <Icon name="grass" className="shrink-0 text-[14px] text-[#D49B35]" />
                    <span className="truncate">
                      {cropLabel(crops.find((crop) => crop.slug === report.cropSlug), lang) || report.cropName}
                    </span>
                  </p>
                  <p className="mt-1 flex min-w-0 items-start gap-1.5 text-[10.5px] leading-4 text-on-surface-variant">
                    <Icon name="store" className="mt-0.5 shrink-0 text-[13px]" />
                    <span className="break-words">
                      {report.mandiName}{report.traderShop ? ` — ${report.traderShop}` : ''}
                    </span>
                  </p>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div className="min-w-0 rounded-[9px] bg-[#F7F8F3] px-2.5 py-2">
                    <span className="block text-[9px] text-on-surface-variant">{copy.rate}</span>
                    <span className="mt-0.5 block truncate text-[12px] font-semibold tabular-nums text-primary">
                      {formatINR(report.pricePerQ)} / q
                    </span>
                  </div>
                  <div className="min-w-0 rounded-[9px] bg-[#F7F8F3] px-2.5 py-2">
                    <span className="block text-[9px] text-on-surface-variant">{copy.peerVotes}</span>
                    <span className="mt-0.5 block truncate text-[12px] font-semibold tabular-nums text-primary">
                      {report.status === 'pending'
                        ? `${Math.max(1, report.peerVotes || 0)} / 3 votes`
                        : `${report.peerVotes || 0} / ${report.peerVotes || 0} votes`}
                    </span>
                  </div>
                </div>
              </article>
            ))}
            {!visibleReports.length && (
              <p className="rounded-[13px] bg-[#F7F8F3] px-3 py-8 text-center text-sm text-on-surface-variant">
                {t.noReports}
              </p>
            )}
          </div>
          <div className="hidden overflow-x-auto px-3 pb-3 sm:block sm:px-4">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr className="bg-[#F4F4EF] text-[10px] font-semibold text-primary">
                  <th className="rounded-l-lg px-2.5 py-2">{copy.date}</th>
                  <th className="px-2.5 py-2">{copy.cropColumn}</th>
                  <th className="px-2.5 py-2">{copy.mandiTrader}</th>
                  <th className="px-2.5 py-2">{copy.rate}</th>
                  <th className="px-2.5 py-2">{copy.peerVotes}</th>
                  <th className="rounded-r-lg px-2.5 py-2">{copy.status}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-primary/10">
                {visibleReports.map((report) => (
                  <tr key={report.id} className="text-[10px] text-primary">
                    <td className="whitespace-nowrap px-2.5 py-2.5 tabular-nums">{dateLabel(report.createdAt, lang)}</td>
                    <td className="whitespace-nowrap px-2.5 py-2.5">
                      <Icon name="grass" className="mr-1 inline text-[12px] text-[#D49B35]" />
                      {cropLabel(crops.find((crop) => crop.slug === report.cropSlug), lang) || report.cropName}
                    </td>
                    <td className="max-w-[240px] truncate px-2.5 py-2.5">
                      {report.mandiName}{report.traderShop ? ` — ${report.traderShop}` : ''}
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-2.5 font-medium tabular-nums">{formatINR(report.pricePerQ)} / q</td>
                    <td className="whitespace-nowrap px-2.5 py-2.5 tabular-nums">
                      {report.status === 'verified' ? `${report.peerVotes || 0} votes` : `${Math.max(1, report.peerVotes || 0)} / 3 votes`}
                    </td>
                    <td className="px-2.5 py-2.5"><ReportStatus report={report} copy={copy} /></td>
                  </tr>
                ))}
                {!visibleReports.length && (
                  <tr><td colSpan="6" className="px-3 py-8 text-center text-sm text-on-surface-variant">{t.noReports}</td></tr>
                )}
              </tbody>
            </table>
          </div>
          {reportsAreSamples && (
            <p className="border-t border-primary/10 px-4 py-2 text-[10px] text-on-surface-variant">{copy.allReportsSample}</p>
          )}
        </section>
      </div>

      {toast && (
        <div role="status" aria-live="polite" className="fixed bottom-20 left-1/2 z-40 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 rounded-xl bg-[#0E4D34] px-4 py-3 text-center text-sm font-medium text-white shadow-xl lg:bottom-6">
          {toast}
        </div>
      )}
      {selectedReceipt && (
        <ReceiptModal report={selectedReceipt} copy={copy} onClose={() => setSelectedReceipt(null)} />
      )}
    </MobileShell>
  );
}
