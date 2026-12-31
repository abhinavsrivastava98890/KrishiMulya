import { Link } from 'react-router-dom';
import { Icon } from '../../components/ui/Icon';
import { formatINR, timeAgo } from '../../utils/format';

function StatCard({ title, value, detail, icon }) {
  return (
    <article className="soft-surface-card rounded-[18px] border border-primary/[0.07] p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="font-label text-[12px] text-on-surface-variant">{title}</span>
        <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-sprout text-leaf">
          <Icon name={icon} className="text-[19px]" />
        </span>
      </div>
      <p className="mt-2 font-display text-[25px] font-semibold leading-tight text-primary tabular-nums">{value}</p>
      <p className="mt-1 text-[11px] text-on-surface-variant">{detail}</p>
    </article>
  );
}

export function TraderOverviewPanel({
  user,
  offers,
  inquiries,
  receipts,
  offersLoading,
  offersError,
  activityLoading,
  activityError,
  onSelectTab,
}) {
  const activeOfferCount = offers.filter((offer) => offer.is_active).length;
  const pendingInquiryCount = inquiries.filter((inquiry) => inquiry.status === 'pending').length;
  const pendingReceiptCount = receipts.filter((receipt) => receipt.status === 'pending').length;
  const recentOffers = [...offers]
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
    .slice(0, 4);
  const recentReceipts = receipts.slice(0, 4);

  return (
    <div className="flex flex-col gap-4">
      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard
          title="Active Buying Rates"
          value={offersLoading ? '…' : offersError ? '—' : activeOfferCount}
          detail={offersLoading ? 'Loading rates' : offersError ? 'Rate data unavailable' : (() => {
            const count = new Set(offers.filter((offer) => offer.is_active).map((offer) => offer.crop_id)).size;
            return `${count} ${count === 1 ? 'crop' : 'crops'} represented`;
          })()}
          icon="grass"
        />
        <StatCard
          title="Pending Inquiries"
          value={activityLoading ? '…' : activityError ? '—' : pendingInquiryCount}
          detail={activityLoading ? 'Loading inquiries' : activityError ? 'Inquiry data unavailable' : 'Awaiting your response'}
          icon="call"
        />
        <StatCard
          title="Receipts to Review"
          value={activityLoading ? '…' : activityError ? '—' : pendingReceiptCount}
          detail={activityLoading ? 'Loading receipts' : activityError ? 'Receipt data unavailable' : 'Farmer purchase confirmations'}
          icon="receipt_long"
        />
        <StatCard
          title="Account Trust"
          value={`${user?.trust_score ?? '—'} / 100`}
          detail="Community account score"
          icon="verified_user"
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <article className="soft-surface-card rounded-[18px] border border-primary/[0.07] p-4">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <h2 className="font-headline text-title-sm text-primary">Latest Buying Rates</h2>
              <p className="text-[11px] text-on-surface-variant">Your recently updated offers.</p>
            </div>
            <Link to="/trader/rates" className="shrink-0 text-[11px] font-semibold text-leaf hover:underline">View My Rates</Link>
          </div>
          {offersLoading ? (
            <div className="h-20 animate-pulse rounded-xl bg-surface-container-low" />
          ) : offersError ? (
            <p role="alert" className="rounded-xl bg-error-container px-3 py-4 text-xs text-on-error-container">Buying rates could not be loaded: {offersError}</p>
          ) : recentOffers.length === 0 ? (
            <div className="rounded-xl bg-surface-container-low px-3 py-4">
              <p className="text-xs text-on-surface-variant">No buying rates published yet.</p>
              <Link to="/trader/new" className="mt-2 inline-flex text-xs font-semibold text-leaf hover:underline">Add a crop rate</Link>
            </div>
          ) : (
            <div className="divide-y divide-outline-variant/60">
              {recentOffers.map((offer) => (
                <div key={offer.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold text-primary">{offer.cropName} · Grade {offer.grade}</p>
                    <p className="truncate text-[10px] text-on-surface-variant">{offer.mandiName} · {timeAgo(offer.updated_at)}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[11px] font-semibold tabular-nums text-primary">{formatINR(offer.offer_price_per_q)}/q</p>
                    <p className={`text-[9px] ${offer.is_active ? 'text-leaf' : 'text-on-surface-variant'}`}>{offer.is_active ? 'Live' : 'Paused'}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="soft-surface-card rounded-[18px] border border-primary/[0.07] p-4">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <h2 className="font-headline text-title-sm text-primary">Recent Farmer Receipts</h2>
              <p className="text-[11px] text-on-surface-variant">Purchase records submitted against accepted inquiries.</p>
            </div>
            <button type="button" onClick={() => onSelectTab('receipts')} className="shrink-0 text-[11px] font-semibold text-leaf hover:underline">Review receipts</button>
          </div>
          {activityLoading ? (
            <div className="h-20 animate-pulse rounded-xl bg-surface-container-low" />
          ) : activityError ? (
            <p role="alert" className="rounded-xl bg-error-container px-3 py-4 text-xs text-on-error-container">Receipt activity could not be loaded: {activityError}</p>
          ) : recentReceipts.length === 0 ? (
            <p className="rounded-xl bg-surface-container-low px-3 py-4 text-xs text-on-surface-variant">No farmer receipts submitted yet.</p>
          ) : (
            <div className="divide-y divide-outline-variant/60">
              {recentReceipts.map((receipt) => (
                <div key={receipt.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold text-primary">{receipt.farmer_name} · {receipt.crop_name}</p>
                    <p className="truncate text-[10px] text-on-surface-variant">{receipt.quantity_q}q · {timeAgo(receipt.created_at)}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[11px] font-semibold tabular-nums text-primary">{formatINR(receipt.price_per_q)}/q</p>
                    <p className={`text-[9px] capitalize ${receipt.status === 'confirmed' ? 'text-leaf' : receipt.status === 'disputed' ? 'text-on-error-container' : 'text-on-surface-variant'}`}>{receipt.status}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      <section className="soft-surface-card rounded-[18px] border border-primary/[0.07] p-4">
        <h2 className="font-headline text-title-sm text-primary">Trader Workflows</h2>
        <p className="mt-0.5 text-[11px] text-on-surface-variant">Open an existing activity area.</p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { id: 'inquiries', label: 'Farmer Inquiries', icon: 'call', count: pendingInquiryCount },
            { id: 'receipts', label: 'Purchase Receipts', icon: 'receipt_long', count: pendingReceiptCount },
            { id: 'demands', label: 'Crop Demand', icon: 'campaign' },
            { id: 'confirm', label: 'Confirm Local Rates', icon: 'fact_check' },
          ].map((item) => (
            <button key={item.id} type="button" onClick={() => onSelectTab(item.id)} className="flex min-h-[56px] items-center gap-2 rounded-xl border border-primary/10 bg-white px-3 text-left text-xs font-medium text-primary hover:bg-surface-container-low">
              <Icon name={item.icon} className="text-[18px] text-leaf" />
              <span className="min-w-0 flex-1">{item.label}</span>
              {item.count !== undefined && !activityLoading && !activityError && <span className="tabular-nums text-on-surface-variant">{item.count}</span>}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
