import { useCallback, useEffect, useState } from 'react';
import { admin } from '../api/community.js';
import { parseError } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import './Admin.css';

const TABS = ['Overview', 'Users', 'Listings', 'Transactions', 'Reports'];
const fmt = (d) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

// Loads one page of a list and exposes reload/paging. `fetcher` is called with { page, ...filters }.
function usePaged(fetcher, filters) {
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ rows: null, meta: null, error: '' });
  const key = JSON.stringify(filters);
  useEffect(() => { setPage(1); }, [key]);
  const load = useCallback(() => {
    fetcher({ page, ...filters }).then((r) => setState({ rows: Object.values(r.data)[0], meta: r.meta, error: '' })).catch((e) => setState({ rows: [], meta: null, error: parseError(e).message }));
  }, [page, key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(load, [load]);
  return { ...state, page, setPage, reload: load };
}

function Pager({ meta, setPage }) {
  if (!meta || meta.pages <= 1) return null;
  return (
    <div className="pager">
      <Button size="sm" variant="secondary" disabled={meta.page <= 1} onClick={() => setPage(meta.page - 1)}>Previous</Button>
      <span>Page {meta.page} of {meta.pages}</span>
      <Button size="sm" variant="secondary" disabled={meta.page >= meta.pages} onClick={() => setPage(meta.page + 1)}>Next</Button>
    </div>
  );
}

function Table({ cols, rows, empty, error }) {
  if (error) return <EmptyState title="Could not load data" text={error} />;
  if (!rows) return <Skeleton height={160} />;
  if (!rows.length) return <p className="muted-note">{empty}</p>;
  return (
    <div className="table-wrap"><table className="table"><thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead><tbody>{rows}</tbody></table></div>
  );
}

function Overview() {
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { admin.stats().then(setS).catch((e) => setError(parseError(e).message)); }, []);
  if (error) return <EmptyState title="Could not load statistics" text={error} />;
  if (!s) return <Skeleton height={120} />;
  const cards = [['Users', s.users], ['Suspended', s.suspended], ['Active listings', s.activeItems], ['Removed listings', s.removedItems], ['Open reports', s.openReports], ['Transactions', s.totalRequests], ['Completed', s.requests?.completed || 0], ['Active loans', (s.requests?.active || 0) + (s.requests?.return_requested || 0)]];
  return <div className="stat-grid">{cards.map(([l, v]) => <div className="card" key={l}><strong>{v}</strong><span>{l}</span></div>)}</div>;
}

function Users() {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const { rows, meta, error, setPage, reload } = usePaged(admin.users, { q: term });
  const toggle = async (u) => {
    try { await admin.setSuspended(u._id, !u.isSuspended); toast.success(u.isSuspended ? 'User reactivated' : 'User suspended'); reload(); }
    catch (e) { toast.error(parseError(e).message); }
  };
  return (
    <>
      <form className="admin-search" onSubmit={(e) => { e.preventDefault(); setTerm(q.trim()); }}><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email" aria-label="Search users" /><Button size="sm" type="submit">Search</Button></form>
      <Table error={error} empty="No users found." cols={['Name', 'Email', 'College', 'Joined', 'Status', '']} rows={rows?.map((u) => (
        <tr key={u._id}><td>{u.name}{u.role === 'admin' && <> <Badge>admin</Badge></>}</td><td>{u.email}</td><td>{u.college}</td><td>{fmt(u.createdAt)}</td>
          <td><Badge tone={u.isSuspended ? 'danger' : 'success'}>{u.isSuspended ? 'Suspended' : 'Active'}</Badge></td>
          <td>{u.role !== 'admin' && <Button size="sm" variant="secondary" onClick={() => toggle(u)}>{u.isSuspended ? 'Reactivate' : 'Suspend'}</Button>}</td></tr>
      ))} />
      <Pager meta={meta} setPage={setPage} />
    </>
  );
}

function Listings() {
  const toast = useToast();
  const [status, setStatus] = useState('active');
  const { rows, meta, error, setPage, reload } = usePaged(admin.items, { status });
  const [confirmId, setConfirmId] = useState(null);
  const remove = async (id) => {
    try { await admin.removeItem(id); toast.success('Listing removed'); setConfirmId(null); reload(); }
    catch (e) { toast.error(parseError(e).message); }
  };
  return (
    <>
      <select className="admin-select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Listing status"><option value="active">Active</option><option value="removed">Removed</option></select>
      <Table error={error} empty="No listings." cols={['Title', 'Owner', 'Category', 'Listed', 'Status', '']} rows={rows?.map((i) => (
        <tr key={i._id}><td>{i.title}</td><td>{i.owner?.name}</td><td>{i.category}</td><td>{fmt(i.createdAt)}</td><td><Badge tone={i.status === 'active' ? 'success' : 'neutral'}>{i.status}</Badge></td>
          <td>{i.status === 'active' && (confirmId === i._id
            ? <><Button size="sm" style={{ background: 'var(--danger)' }} onClick={() => remove(i._id)}>Confirm remove</Button> <Button size="sm" variant="ghost" onClick={() => setConfirmId(null)}>Cancel</Button></>
            : <Button size="sm" variant="secondary" onClick={() => setConfirmId(i._id)}>Remove</Button>)}</td></tr>
      ))} />
      <Pager meta={meta} setPage={setPage} />
    </>
  );
}

function Transactions() {
  const [status, setStatus] = useState('');
  const { rows, meta, error, setPage } = usePaged(admin.requests, { status });
  return (
    <>
      <select className="admin-select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Transaction status"><option value="">All statuses</option>{['pending', 'approved', 'active', 'return_requested', 'completed', 'rejected', 'cancelled'].map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</select>
      <Table error={error} empty="No transactions." cols={['Item', 'Borrower', 'Owner', 'Dates', 'Status']} rows={rows?.map((r) => (
        <tr key={r._id}><td>{r.item?.title || r.itemTitle}</td><td>{r.borrower?.name}</td><td>{r.owner?.name}</td><td>{fmt(r.startDate)} – {fmt(r.endDate)}</td><td><Badge tone={r.status === 'completed' ? 'success' : 'default'}>{r.status.replace('_', ' ')}</Badge></td></tr>
      ))} />
      <Pager meta={meta} setPage={setPage} />
    </>
  );
}

function Reports() {
  const toast = useToast();
  const [status, setStatus] = useState('open');
  const [expanded, setExpanded] = useState(null);
  const { rows, meta, error, setPage, reload } = usePaged(admin.reports, { status });
  const act = async (id, payload, msg) => {
    try { await admin.reviewReport(id, payload); toast.success(msg); reload(); }
    catch (e) { toast.error(parseError(e).message); reload(); }
  };
  return (
    <>
      <select className="admin-select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Report status"><option value="open">Open</option><option value="resolved">Resolved</option><option value="dismissed">Dismissed</option></select>
      <Table error={error} empty={status === 'open' ? 'No open reports. Nice and quiet.' : 'Nothing here.'} cols={['Target', 'Reason', 'Details', 'Reported by', 'Date', '']} rows={rows?.map((r) => (
        <tr key={r._id}>
          <td>
            {r.targetType === 'conversation' ? (
              <>
                <Badge tone="warning">Conversation</Badge> {r.item?.title || 'Chat thread'}
                {r.evidence?.length > 0 && (
                  <div style={{ marginTop: 6 }}>
                    <Button size="sm" variant="ghost" onClick={() => setExpanded(expanded === r._id ? null : r._id)}>
                      {expanded === r._id ? 'Hide messages' : `View evidence (${r.evidence.length})`}
                    </Button>
                    {expanded === r._id && (
                      <div style={{ marginTop: 6, padding: 8, background: 'var(--bg)', borderRadius: 8, fontSize: '.82rem', maxHeight: 200, overflowY: 'auto' }}>
                        {r.evidence.map((m, idx) => (
                          <div key={idx} style={{ marginBottom: 4 }}><strong>{m.senderName}:</strong> {m.text}</div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <>{r.item?.title || 'Deleted item'}{r.item?.status === 'removed' && <> <Badge tone="neutral">removed</Badge></>}<br /><small className="muted">Owner: {r.item?.owner?.name}</small></>
            )}
          </td>
          <td>{r.reason}</td>
          <td>{r.details || '–'}</td>
          <td>{r.reporter?.name}</td>
          <td>{fmt(r.createdAt)}</td>
          <td>{r.status === 'open' && <span className="row-actions">
            {r.targetType !== 'conversation'
              ? <Button size="sm" onClick={() => act(r._id, { action: 'resolve', removeListing: true }, 'Listing removed and report resolved')}>Remove listing</Button>
              : <Button size="sm" onClick={() => act(r._id, { action: 'resolve' }, 'Report resolved')}>Resolve</Button>}
            <Button size="sm" variant="secondary" onClick={() => act(r._id, { action: 'dismiss' }, 'Report dismissed')}>Dismiss</Button></span>}</td>
        </tr>
      ))} />
      <Pager meta={meta} setPage={setPage} />
    </>
  );
}

const VIEWS = { Overview, Users, Listings, Transactions, Reports };

export default function Admin() {
  const [tab, setTab] = useState('Overview');
  const View = VIEWS[tab];
  return (
    <div className="container section admin">
      <p className="eyebrow">Admin</p>
      <h1>Platform administration</h1>
      <div className="tabs" role="tablist">{TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'tab on' : 'tab'} onClick={() => setTab(t)}>{t}</button>)}</div>
      <View />
    </div>
  );
}
