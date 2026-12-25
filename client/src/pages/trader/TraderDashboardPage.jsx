import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { useAuth } from '../../context/AuthContext';
import { formatINR, timeAgo } from '../../utils/format';

export function TraderDashboardPage() {
  const { user } = useAuth();
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [draftPrice, setDraftPrice] = useState('');
  const [error, setError] = useState('');

  const loadOffers = useCallback(async () => {
    setLoading(true);
    try {
      const scope = user?.role === 'admin' ? 'all' : 'mine';
      const data = await apiRequest(`/api/offers?scope=${scope}`);
      setOffers(data.offers || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadOffers();
  }, [loadOffers]);

  const handleToggleActive = async (offer) => {
    try {
      const res = await apiRequest(`/api/offers/${offer.id}`, {
        method: 'PATCH',
        body: { isActive: !offer.is_active },
      });
      setOffers((prev) => prev.map((o) => (o.id === offer.id ? res.offer : o)));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSavePrice = async (offer) => {
    const num = Number(draftPrice);
    if (!num || num <= 0) return;
    try {
      const res = await apiRequest(`/api/offers/${offer.id}`, {
        method: 'PATCH',
        body: { offerPricePerQ: num },
      });
      setOffers((prev) => prev.map((o) => (o.id === offer.id ? res.offer : o)));
      setEditingId(null);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id) => {
    try {
      await apiRequest(`/api/offers/${id}`, { method: 'DELETE' });
      setOffers((prev) => prev.filter((o) => o.id !== id));
    } catch (err) {
      setError(err.message);
    }
  };

  const activeCount = offers.filter((o) => o.is_active).length;

  return (
    <MobileShell subtitle={user?.organization_name || 'Trader / FPO Portal'}>
      <div className="flex flex-col gap-4">
        <section className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-headline text-headline-md text-on-surface">Trader / FPO Desk</h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Manage buying offers, quality grades &amp; live mandi prices
            </p>
          </div>
          <Link
            to="/trader/new"
            className="inline-flex items-center gap-1 min-h-[40px] px-3.5 rounded-full bg-primary text-on-primary font-label text-label-sm shrink-0"
          >
            <Icon name="add" className="text-[18px]" />
            <span>New</span>
          </Link>
        </section>

        {/* Summary KPIs */}
        <section className="grid grid-cols-2 gap-3">
          <div className="bg-primary text-on-primary rounded-lg p-4 flex flex-col gap-1">
            <span className="font-label text-label-sm text-on-primary-container">Active Offers</span>
            <span className="font-display text-display-lg-mobile text-secondary-container tabular-nums">
              {activeCount}
            </span>
          </div>
          <div className="bg-surface-container-lowest rounded-lg p-4 border border-outline-variant/70 flex flex-col gap-1">
            <span className="font-label text-label-sm text-on-surface-variant">Total Listed</span>
            <span className="font-display text-display-lg-mobile text-on-surface tabular-nums">
              {offers.length}
            </span>
          </div>
        </section>

        {error && (
          <div className="p-3 rounded-md bg-error-container text-on-error-container font-body text-body-md">
            {error}
          </div>
        )}

        {/* Offers List */}
        {loading ? (
          <div className="h-36 rounded-lg bg-surface-container-lowest animate-pulse" />
        ) : offers.length === 0 ? (
          <div className="bg-surface-container-lowest rounded-lg p-6 text-center border border-outline-variant/60 flex flex-col items-center gap-3">
            <Icon name="handshake" className="text-[36px] text-outline" />
            <p className="font-body text-body-md text-on-surface-variant">
              No buying offers published yet. Post your first offer to reach nearby farmers.
            </p>
            <Link
              to="/trader/new"
              className="px-5 py-2.5 rounded-full bg-primary text-on-primary font-label text-label-lg"
            >
              Create Buying Offer
            </Link>
          </div>
        ) : (
          <section className="flex flex-col gap-3">
            {offers.map((offer) => (
              <article
                key={offer.id}
                className={`bg-surface-container-lowest rounded-lg p-4 border shadow-sm flex flex-col gap-3 ${
                  offer.is_active ? 'border-primary/40' : 'border-outline-variant/60 opacity-75'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {offer.cropIcon && (
                      <img
                        src={offer.cropIcon}
                        alt={offer.cropName}
                        className="w-10 h-10 rounded-full object-cover border border-outline-variant shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h2 className="font-title text-title-md text-on-surface truncate">
                          {offer.cropName} · Grade {offer.grade}
                        </h2>
                        <span
                          className={`px-2 py-0.5 rounded-full font-label text-[10px] uppercase ${
                            offer.is_active
                              ? 'bg-secondary-container text-on-secondary-container'
                              : 'bg-surface-container text-on-surface-variant'
                          }`}
                        >
                          {offer.is_active ? 'Live' : 'Paused'}
                        </span>
                      </div>
                      <p className="font-body text-body-md text-on-surface-variant truncate">
                        {offer.mandiName} · {offer.buyer_name}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-headline text-headline-md text-primary tabular-nums">
                      {formatINR(offer.offer_price_per_q)}
                    </span>
                    <p className="font-label text-[11px] text-on-surface-variant">per quintal</p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-label-sm font-label text-on-surface-variant bg-surface-container-low rounded-md px-3 py-2">
                  <span>
                    Qty: {offer.min_qty_q}–{offer.max_qty_q} q
                  </span>
                  <span>Updated {timeAgo(offer.updated_at)}</span>
                </div>

                {offer.notes && (
                  <p className="font-body text-body-md text-on-surface-variant">{offer.notes}</p>
                )}

                {editingId === offer.id ? (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="number"
                      min={1}
                      value={draftPrice}
                      onChange={(e) => setDraftPrice(e.target.value)}
                      className="flex-1 min-h-[40px] px-3 rounded-md bg-surface-container-low border border-outline-variant tabular-nums"
                      placeholder="New ₹/q"
                    />
                    <button
                      type="button"
                      onClick={() => handleSavePrice(offer)}
                      className="min-h-[40px] px-4 rounded-full bg-primary text-on-primary font-label text-label-sm"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="min-h-[40px] px-3 rounded-full bg-surface-container-low text-on-surface font-label text-label-sm"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2 pt-1 border-t border-outline-variant/50">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(offer.id);
                        setDraftPrice(String(offer.offer_price_per_q));
                      }}
                      className="min-h-[38px] rounded-full bg-surface-container-low border border-outline-variant font-label text-label-sm text-on-surface"
                    >
                      Update ₹
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(offer)}
                      className="min-h-[38px] rounded-full bg-surface-variant font-label text-label-sm text-primary"
                    >
                      {offer.is_active ? 'Pause' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(offer.id)}
                      className="min-h-[38px] rounded-full bg-error-container font-label text-label-sm text-on-error-container"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </article>
            ))}
          </section>
        )}
      </div>
    </MobileShell>
  );
}
