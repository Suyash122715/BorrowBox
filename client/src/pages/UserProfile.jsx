import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { BadgeCheck, ShieldBan } from 'lucide-react';
import { fetchUserProfile, blockUser, unblockUser } from '../api/community.js';
import { parseError } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { assetUrl } from '../utils/assets.js';
import Avatar from '../components/ui/Avatar.jsx';
import Stars from '../components/ui/Stars.jsx';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';
import './Profile.css';

export function ReviewList({ reviews }) {
  if (!reviews.length) return <p className="muted">No reviews yet.</p>;
  return (
    <ul className="reviews">
      {reviews.map((r) => (
        <li key={r._id} className="card">
          <div className="review-top">
            <Avatar name={r.reviewer?.name || '?'} src={assetUrl(r.reviewer?.avatar)} size={32} />
            <div><strong>{r.reviewer?.name || 'Former member'}</strong><Stars value={r.rating} size={14} /></div>
            <Badge tone="success"><BadgeCheck size={13} /> Verified transaction</Badge>
          </div>
          {r.comment && <p>{r.comment}</p>}
          <small className="muted">{r.item?.title ? `For “${r.item.title}” · ` : ''}{new Date(r.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</small>
        </li>
      ))}
    </ul>
  );
}

export function StatsRow({ stats }) {
  return (
    <div className="stat-row">
      <div className="card"><strong>{stats.itemsListed}</strong><span>Items listed</span></div>
      <div className="card"><strong>{stats.itemsBorrowed}</strong><span>Items borrowed</span></div>
      <div className="card"><strong>{stats.completedLending}</strong><span>Completed lends</span></div>
    </div>
  );
}

export default function UserProfile() {
  const { id } = useParams();
  const { user: me } = useAuth();
  const toast = useToast();
  const [state, setState] = useState({ data: null, error: '' });
  const [blockBusy, setBlockBusy] = useState(false);
  useEffect(() => {
    setState({ data: null, error: '' });
    fetchUserProfile(id).then((data) => setState({ data, error: '' })).catch((e) => setState({ data: null, error: e.response?.status === 404 ? 'notfound' : parseError(e).message }));
  }, [id]);
  const { data, error } = state;
  if (error) return <div className="container section"><EmptyState title={error === 'notfound' ? 'Member not found' : 'Could not load this profile'} text={error === 'notfound' ? 'This account may no longer be active.' : error} /></div>;
  if (!data) return <div className="container section"><Skeleton height={220} /></div>;
  const { user, stats, reviews, isBlocked } = data;
  const isMe = me && String(me._id) === String(user._id);

  const toggleBlock = async () => {
    setBlockBusy(true);
    try {
      if (isBlocked) {
        await unblockUser(user._id);
        setState((s) => ({ ...s, data: { ...s.data, isBlocked: false } }));
        toast.success(`Unblocked ${user.name}`);
      } else {
        await blockUser(user._id);
        setState((s) => ({ ...s, data: { ...s.data, isBlocked: true } }));
        toast.success(`Blocked ${user.name}`);
      }
    } catch (e) {
      toast.error(parseError(e).message);
    } finally {
      setBlockBusy(false);
    }
  };

  return (
    <div className="container section profile-grid">
      <aside className="card profile-card">
        <Avatar name={user.name} src={assetUrl(user.avatar)} size={96} />
        <h1>{user.name}</h1>
        {user.collegeDomainVerified && (
          <Badge tone="success"><BadgeCheck size={13} /> College email domain</Badge>
        )}
        <p className="muted">{user.department}, Year {user.year}</p>
        <p className="muted">{user.college}</p>
        <p className="muted small">Member since {new Date(user.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</p>
        {user.ratingCount ? <p><Stars value={user.ratingAvg} /> <span className="muted small">{user.ratingAvg.toFixed(1)} ({user.ratingCount})</span></p> : <p className="muted small">No reviews yet</p>}
        {me && !isMe && (
          <Button size="sm" variant="secondary" disabled={blockBusy} onClick={toggleBlock} style={{ marginTop: 8 }}>
            <ShieldBan size={14} /> {isBlocked ? 'Unblock user' : 'Block user'}
          </Button>
        )}
      </aside>
      <div style={{ display: 'grid', gap: 'var(--space-5)' }}>
        <StatsRow stats={stats} />
        <section><h2 style={{ marginBottom: 12 }}>Reviews</h2><ReviewList reviews={reviews} /></section>
      </div>
    </div>
  );
}
