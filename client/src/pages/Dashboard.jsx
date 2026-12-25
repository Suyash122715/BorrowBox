import { useCallback, useEffect, useState } from 'react';
import { Boxes, Inbox, PackageCheck, CheckCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { parseError } from '../api/client.js';
import { fetchIncoming, fetchOutgoing, changeStatus } from '../api/requests.js';
import { fetchMyItems } from '../api/items.js';
import Button from '../components/ui/Button.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import MyListings from '../components/items/MyListings.jsx';
import RequestCard from '../components/requests/RequestCard.jsx';
import './Dashboard.css';

const ACTION_MESSAGES = { approve: 'Request approved', reject: 'Request rejected', cancel: 'Request cancelled', handover: 'Marked as handed over', request_return: 'Return reported. Waiting for the owner to confirm', complete: 'Marked as returned. Transaction complete' };

function Section({ title, count, children }) {
  return (
    <section>
      <h2>{title}{count != null && <span className="count-pill">{count}</span>}</h2>
      {children}
    </section>
  );
}

export default function Dashboard() {
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const [data, setData] = useState({ incoming: null, outgoing: null, listed: null, error: '' });
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    Promise.all([fetchIncoming(), fetchOutgoing(), fetchMyItems()])
      .then(([incoming, outgoing, items]) => setData({ incoming, outgoing, listed: items.length, error: '' }))
      .catch((e) => setData((d) => ({ ...d, error: parseError(e).message })));
  }, []);
  useEffect(load, [load]);

  const act = async (id, action) => {
    setBusyId(id);
    try { await changeStatus(id, action); toast.success(ACTION_MESSAGES[action]); load(); }
    catch (e) { toast.error(parseError(e).message); load(); } // reload so stale buttons disappear
    finally { setBusyId(null); }
  };

  const { incoming, outgoing, listed, error } = data;
  const ready = incoming && outgoing;

  // Split the lists into the dashboard sections.
  const incomingOpen = ready ? incoming.filter((r) => !['completed'].includes(r.status)) : [];
  const outgoingPending = ready ? outgoing.filter((r) => ['pending', 'approved', 'rejected', 'cancelled'].includes(r.status)) : [];
  const borrowedNow = ready ? outgoing.filter((r) => ['active', 'return_requested'].includes(r.status)) : [];
  const returned = ready ? [...incoming.map((r) => ({ r, role: 'owner' })), ...outgoing.map((r) => ({ r, role: 'borrower' }))].filter(({ r }) => r.status === 'completed').slice(0, 6) : [];

  const cards = ready ? [
    { icon: Boxes, label: 'Items listed', value: listed },
    { icon: Inbox, label: 'Active requests', value: outgoing.filter((r) => ['pending', 'approved'].includes(r.status)).length + incoming.filter((r) => r.status === 'pending').length },
    { icon: PackageCheck, label: 'Currently borrowed', value: borrowedNow.length },
    { icon: CheckCheck, label: 'Completed', value: incoming.filter((r) => r.status === 'completed').length + outgoing.filter((r) => r.status === 'completed').length },
  ] : [];

  return (
    <div className="container section dash">
      <div className="dash-head">
        <div>
          <p className="eyebrow">Dashboard{isAdmin ? ' · admin' : ''}</p>
          <h1>Hi, {user.name.split(' ')[0]}</h1>
        </div>
        <Button to="/items/new">List an item</Button>
      </div>

      {error && <EmptyState title="Could not load your activity" text={error} action={<Button onClick={load}>Try again</Button>} />}

      <div className="summary">
        {ready ? cards.map(({ icon: Icon, label, value }) => (
          <div className="card summary-card" key={label}><span className="step-icon"><Icon size={18} /></span><strong>{value}</strong><span>{label}</span></div>
        )) : !error && Array.from({ length: 4 }, (_, i) => <Skeleton key={i} height={92} />)}
      </div>

      <Section title="Incoming requests" count={ready ? incomingOpen.length : null}>
        {!ready ? <Skeleton height={80} /> : incomingOpen.length === 0
          ? <p className="muted-note">No one has requested your items yet.</p>
          : <div className="req-list">{incomingOpen.map((r) => <RequestCard key={r._id} request={r} role="owner" busyId={busyId} onAction={act} onReviewed={load} />)}</div>}
      </Section>

      <Section title="Outgoing requests" count={ready ? outgoingPending.length : null}>
        {!ready ? <Skeleton height={80} /> : outgoingPending.length === 0
          ? <p className="muted-note">You have not requested anything. <a href="/explore">Explore items</a>.</p>
          : <div className="req-list">{outgoingPending.map((r) => <RequestCard key={r._id} request={r} role="borrower" busyId={busyId} onAction={act} onReviewed={load} />)}</div>}
      </Section>

      <Section title="Currently borrowed" count={ready ? borrowedNow.length : null}>
        {!ready ? <Skeleton height={80} /> : borrowedNow.length === 0
          ? <p className="muted-note">Nothing borrowed right now.</p>
          : <div className="req-list">{borrowedNow.map((r) => <RequestCard key={r._id} request={r} role="borrower" busyId={busyId} onAction={act} onReviewed={load} />)}</div>}
      </Section>

      <Section title="Recently returned" count={ready ? returned.length : null}>
        {!ready ? <Skeleton height={80} /> : returned.length === 0
          ? <p className="muted-note">Completed transactions will show up here.</p>
          : <div className="req-list">{returned.map(({ r, role }) => <RequestCard key={r._id} request={r} role={role} onAction={act} onReviewed={load} />)}</div>}
      </Section>

      <Section title="My listings"><MyListings /></Section>
    </div>
  );
}
