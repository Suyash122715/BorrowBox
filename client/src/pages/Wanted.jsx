import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, MapPin, Plus, X, MessageSquare } from 'lucide-react';
import { fetchWanted, createWanted, closeWanted, respondToWanted } from '../api/wanted.js';
import { fetchMyItems } from '../api/items.js';
import { parseError } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { CATEGORIES } from '../utils/constants.js';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';
import { assetUrl } from '../utils/assets.js';
import './Wanted.css';

const fmt = (d) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export default function Wanted() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [posts, setPosts] = useState(null);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', category: CATEGORIES[0], neededBy: '', campusArea: '', notes: '' });
  const [busy, setBusy] = useState(false);
  const [myItems, setMyItems] = useState([]);
  const [respondingId, setRespondingId] = useState(null);
  const [selectedItemId, setSelectedItemId] = useState('');

  const load = useCallback(() => {
    fetchWanted(category ? { category } : {})
      .then((rows) => { setPosts(rows); setError(''); })
      .catch((e) => setError(parseError(e).message));
  }, [category]);

  useEffect(load, [load]);
  useEffect(() => {
    if (user) fetchMyItems().then(setMyItems).catch(() => setMyItems([]));
  }, [user]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await createWanted(form);
      toast.success('Wanted post published');
      setShowForm(false);
      setForm({ title: '', category: CATEGORIES[0], neededBy: '', campusArea: '', notes: '' });
      load();
    } catch (err) {
      toast.error(parseError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const handleClose = async (id) => {
    try {
      await closeWanted(id);
      toast.success('Post closed');
      load();
    } catch (err) {
      toast.error(parseError(err).message);
    }
  };

  const handleRespond = async (postId) => {
    try {
      const { conversationId } = await respondToWanted(postId, selectedItemId || null);
      setRespondingId(null);
      setSelectedItemId('');
      navigate(`/messages?c=${conversationId}`);
    } catch (err) {
      toast.error(parseError(err).message);
    }
  };

  return (
    <div className="container section wanted-page">
      <div className="wanted-head">
        <div>
          <p className="eyebrow">Community board</p>
          <h1>Wanted items</h1>
          <p className="muted">Need something for a lab, exam, or weekend? Post it here and classmates who have it can reach out.</p>
        </div>
        {user ? (
          <Button onClick={() => setShowForm((v) => !v)}>
            {showForm ? <><X size={16} /> Cancel</> : <><Plus size={16} /> Post a need</>}
          </Button>
        ) : (
          <Button to="/login" state={{ from: '/wanted' }}>Log in to post</Button>
        )}
      </div>

      {showForm && (
        <form className="card wanted-form" onSubmit={submit}>
          <h2>What do you need?</h2>
          <div className="wanted-grid">
            <label>
              Item title
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Lab Coat (Size M)" required minLength={3} maxLength={100} />
            </label>
            <label>
              Category
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label>
              Needed by
              <input type="date" value={form.neededBy} onChange={(e) => setForm({ ...form, neededBy: e.target.value })} min={new Date().toISOString().slice(0, 10)} required />
            </label>
            <label>
              Campus area
              <input value={form.campusArea} onChange={(e) => setForm({ ...form, campusArea: e.target.value })} placeholder="e.g. Main Library, Block B" required maxLength={100} />
            </label>
          </div>
          <label>
            Notes (optional)
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Any extra details like size, model, or timing" maxLength={300} />
          </label>
          <div><Button type="submit" disabled={busy}>{busy ? 'Posting…' : 'Publish wanted post'}</Button></div>
        </form>
      )}

      <div className="wanted-filters">
        <button type="button" className={!category ? 'chip on' : 'chip'} onClick={() => setCategory('')}>All</button>
        {CATEGORIES.map((c) => (
          <button key={c} type="button" className={category === c ? 'chip on' : 'chip'} onClick={() => setCategory(c)}>{c}</button>
        ))}
      </div>

      {error && <EmptyState title="Could not load wanted board" text={error} action={<Button onClick={load}>Retry</Button>} />}
      {!posts && !error && <Skeleton height={120} />}
      {posts && posts.length === 0 && (
        <EmptyState title="No open wanted posts" text="Be the first to post something you need on campus." />
      )}
      {posts && posts.length > 0 && (
        <div className="wanted-list">
          {posts.map((p) => {
            const mine = user && String(p.requester?._id) === String(user._id);
            return (
              <article key={p._id} className="card wanted-card">
                <div className="wanted-top">
                  <Badge tone="neutral">{p.category}</Badge>
                  <span className="small muted"><CalendarDays size={13} style={{ verticalAlign: 'middle' }} /> Needed by {fmt(p.neededBy)}</span>
                </div>
                <h3>{p.title}</h3>
                {p.notes && <p className="muted small">{p.notes}</p>}
                <div className="wanted-meta">
                  <span className="small muted"><MapPin size={13} style={{ verticalAlign: 'middle' }} /> {p.campusArea}</span>
                  <span className="wanted-user">
                    <Avatar name={p.requester?.name || '?'} src={assetUrl(p.requester?.avatar)} size={20} />
                    <span className="small">{p.requester?.name}</span>
                  </span>
                </div>
                <div className="wanted-actions">
                  {mine ? (
                    <Button size="sm" variant="secondary" onClick={() => handleClose(p._id)}>Close post</Button>
                  ) : user ? (
                    respondingId === p._id ? (
                      <div className="wanted-respond">
                        <select value={selectedItemId} onChange={(e) => setSelectedItemId(e.target.value)} aria-label="Link one of your listings (optional)">
                          <option value="">No listing attached (just message)</option>
                          {myItems.map((i) => <option key={i._id} value={i._id}>{i.title}</option>)}
                        </select>
                        <Button size="sm" onClick={() => handleRespond(p._id)}>Open chat</Button>
                        <Button size="sm" variant="ghost" onClick={() => setRespondingId(null)}>Cancel</Button>
                      </div>
                    ) : (
                      <Button size="sm" onClick={() => setRespondingId(p._id)}><MessageSquare size={14} /> I have this</Button>
                    )
                  ) : (
                    <Button size="sm" variant="secondary" to="/login" state={{ from: '/wanted' }}>Log in to respond</Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
