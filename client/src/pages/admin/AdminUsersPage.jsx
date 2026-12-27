import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { TrustBadge } from '../../components/ui/TrustBadge';

export function AdminUsersPage() {
  const [searchParams] = useSearchParams();
  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState('all');
  const [blockedOnly, setBlockedOnly] = useState(searchParams.get('blocked') === 'true');
  const [queryText, setQueryText] = useState('');
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState(null);
  const [roleDrafts, setRoleDrafts] = useState({});
  const [blockModalUser, setBlockModalUser] = useState(null);
  const [blockReason, setBlockReason] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const p = new URLSearchParams();
      if (roleFilter !== 'all') p.set('role', roleFilter);
      if (blockedOnly) p.set('blocked', 'true');
      if (queryText.trim()) p.set('q', queryText.trim());
      const res = await apiRequest(`/api/admin/users?${p.toString()}`);
      const list = res.users || [];
      setUsers(list);
      setRoleDrafts(Object.fromEntries(list.map((u) => [u.id, u.role])));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [roleFilter, blockedOnly, queryText]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleUnblock = async (u) => {
    setActingId(u.id);
    setMsg('');
    setError('');
    try {
      await apiRequest(`/api/admin/users/${u.id}/unblock`, { method: 'PATCH', body: {} });
      setMsg(`${u.full_name} unblocked.`);
      await loadUsers();
    } catch (err) {
      setError(err.message);
    } finally {
      setActingId(null);
    }
  };

  const handleConfirmBlock = async (e) => {
    e.preventDefault();
    if (!blockModalUser) return;
    setActingId(blockModalUser.id);
    setMsg('');
    setError('');
    try {
      await apiRequest(`/api/admin/users/${blockModalUser.id}/block`, {
        method: 'PATCH',
        body: {
          reason:
            blockReason.trim() || 'Suspended by governance desk for spam/suspicious activity',
        },
      });
      setMsg(`${blockModalUser.full_name} blocked immediately (cache invalidated).`);
      setBlockModalUser(null);
      setBlockReason('');
      await loadUsers();
    } catch (err) {
      setError(err.message);
    } finally {
      setActingId(null);
    }
  };

  const handleRoleSave = async (u) => {
    const nextRole = roleDrafts[u.id];
    if (!nextRole || nextRole === u.role) return;
    setActingId(u.id);
    setMsg('');
    setError('');
    try {
      await apiRequest(`/api/admin/users/${u.id}/role`, {
        method: 'PATCH',
        body: { role: nextRole },
      });
      setMsg(`${u.full_name} role updated to ${nextRole}.`);
      await loadUsers();
    } catch (err) {
      setError(err.message);
    } finally {
      setActingId(null);
    }
  };

  return (
    <MobileShell wide subtitle="Users, Spam Blocking & Validator Promotion">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="font-headline text-headline-md text-primary">Users &amp; Spam Control</h1>
          <p className="font-body text-[13px] text-on-surface-variant">
            Block spam/bot accounts immediately with a logged reason, or assign Farmer / Trader / Verifier roles cleanly
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            placeholder="Search name, phone or email…"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            className="flex-1 min-w-[200px] min-h-[40px] px-3.5 rounded-full bg-white border border-outline-variant text-[13px]"
          />
          {['all', 'farmer', 'trader', 'verifier', 'admin'].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={`min-h-[38px] px-3.5 rounded-full font-label text-[12px] capitalize ${
                roleFilter === r
                  ? 'bg-primary text-on-primary shadow-pill'
                  : 'bg-white border border-primary/10 text-on-surface'
              }`}
            >
              {r}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setBlockedOnly((v) => !v)}
            className={`min-h-[38px] px-3.5 rounded-full font-label text-[12px] ${
              blockedOnly
                ? 'bg-error text-white'
                : 'bg-error-container text-on-error-container'
            }`}
          >
            Blocked Only
          </button>
        </div>

        {msg && <div className="p-3 rounded-[14px] bg-sprout text-on-secondary-container font-label text-label-sm">{msg}</div>}
        {error && <div className="p-3 rounded-[14px] bg-error-container text-on-error-container font-body text-body-md">{error}</div>}

        {loading ? (
          <div className="h-44 rounded-[20px] bg-white animate-pulse shadow-card-soft" />
        ) : (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {users.map((u) => {
              const draft = roleDrafts[u.id] || u.role;
              const roleChanged = draft !== u.role;
              return (
                <article
                  key={u.id}
                  className={`soft-surface-card rounded-[20px] p-4 flex flex-col gap-3 ${
                    u.is_blocked ? 'ring-1 ring-error/45 bg-error-container/20' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="font-headline text-[15px] font-medium text-primary truncate">
                          {u.full_name}
                        </h2>
                        <span className="px-2 py-0.5 rounded-full bg-sprout text-primary font-label text-[10.5px] uppercase">
                          {u.role}
                        </span>
                        {u.is_blocked && (
                          <span className="px-2 py-0.5 rounded-full bg-error text-white font-label text-[10.5px] uppercase">
                            Blocked
                          </span>
                        )}
                      </div>
                      <p className="font-mono text-[11.5px] text-on-surface-variant truncate mt-0.5">
                        {u.phone || u.email || '—'} · {u.district}
                      </p>
                      {u.is_blocked && u.blocked_reason && (
                        <p className="font-body text-[11.5px] text-error mt-1">
                          Reason: {u.blocked_reason}
                        </p>
                      )}
                    </div>
                    <TrustBadge score={u.trust_score} />
                  </div>

                  <div className="flex items-center gap-4 text-[12px] font-label text-on-surface-variant">
                    <span>Reports: {u.reportsCount ?? 0}</span>
                    <span className={u.flaggedCount > 0 ? 'text-error' : ''}>
                      Flagged: {u.flaggedCount ?? 0}
                    </span>
                    <span>Votes: {u.votes_cast ?? 0}</span>
                  </div>

                  {u.role !== 'admin' && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-outline-variant/50">
                      <select
                        aria-label={`Role for ${u.full_name}`}
                        value={draft}
                        onChange={(e) =>
                          setRoleDrafts((prev) => ({ ...prev, [u.id]: e.target.value }))
                        }
                        className="min-h-[38px] px-3 rounded-full bg-surface-container-low border border-outline-variant font-label text-[12px] text-primary"
                      >
                        <option value="farmer">Farmer</option>
                        <option value="trader">Trader</option>
                        <option value="verifier">Verifier</option>
                      </select>
                      <button
                        type="button"
                        disabled={!roleChanged || actingId === u.id}
                        onClick={() => handleRoleSave(u)}
                        className="min-h-[38px] px-3.5 rounded-full bg-sprout text-primary border border-leaf/20 font-label text-[12px] disabled:opacity-45"
                      >
                        Update Role
                      </button>
                      <button
                        type="button"
                        disabled={actingId === u.id}
                        onClick={() =>
                          u.is_blocked
                            ? handleUnblock(u)
                            : (setBlockModalUser(u), setBlockReason(''))
                        }
                        className={`ml-auto min-h-[38px] px-4 rounded-full font-label text-[12px] inline-flex items-center gap-1 disabled:opacity-50 ${
                          u.is_blocked
                            ? 'bg-primary text-on-primary'
                            : 'bg-error-container text-on-error-container'
                        }`}
                      >
                        <Icon name={u.is_blocked ? 'check_circle' : 'block'} className="text-[16px]" />
                        <span>{u.is_blocked ? 'Unblock' : 'Block'}</span>
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        )}
      </div>

      {/* Block Confirmation & Reason Modal */}
      {blockModalUser && (
        <div
          className="fixed inset-0 z-50 bg-forest/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setBlockModalUser(null)}
        >
          <form
            onSubmit={handleConfirmBlock}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[24px] bg-white border border-outline-variant p-5 flex flex-col gap-3 shadow-nav"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-title-md text-primary">
                Block {blockModalUser.full_name}?
              </h2>
              <button
                type="button"
                onClick={() => setBlockModalUser(null)}
                className="w-8 h-8 rounded-full hover:bg-surface-container-low flex items-center justify-center"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <p className="font-body text-[13px] text-on-surface-variant">
              This user will immediately lose API access and be blocked from OTP login until unblocked.
            </p>
            <input
              type="text"
              required
              autoFocus
              placeholder="Reason (e.g. Repeated fake price submissions)"
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              className="min-h-[42px] px-3.5 rounded-[12px] bg-surface-container-low border border-outline-variant text-[13px]"
            />
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setBlockModalUser(null)}
                className="min-h-[38px] px-4 rounded-full bg-surface-container-low text-primary font-label text-[12px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actingId === blockModalUser.id}
                className="min-h-[38px] px-5 rounded-full bg-error text-white font-label text-[12px] disabled:opacity-50"
              >
                Confirm Block
              </button>
            </div>
          </form>
        </div>
      )}
    </MobileShell>
  );
}
