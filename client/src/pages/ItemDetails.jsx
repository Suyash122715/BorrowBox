import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { MapPin, CalendarDays, Info, Pencil, Trash2, Star, MessageSquare, Share2 } from 'lucide-react';
import { fetchItem, fetchItems, deleteItem } from '../api/items.js';
import { startConversation } from '../api/conversations.js';
import { parseError } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import ItemImage from '../components/items/ItemImage.jsx';
import ItemCard from '../components/items/ItemCard.jsx';
import Badge from '../components/ui/Badge.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Button from '../components/ui/Button.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';
import RequestPanel from '../components/items/RequestPanel.jsx';
import ReportForm from '../components/items/ReportForm.jsx';
import HeartButton from '../components/items/HeartButton.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import { assetUrl } from '../utils/assets.js';
import './ItemDetails.css';

const fmt = (d) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export default function ItemDetails() {
  const { id } = useParams();
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [item, setItem] = useState(null);
  const [error, setError] = useState('');
  const [active, setActive] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [msgBusy, setMsgBusy] = useState(false);
  const [moreOwner, setMoreOwner] = useState([]);
  const [similar, setSimilar] = useState([]);
  const touchStartX = useRef(null);

  const shareLink = async () => {
    const url = window.location.href;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const el = document.createElement('textarea');
        el.value = url;
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      toast.success('Listing link copied');
    } catch {
      toast.error('Could not copy link. Copy it from the address bar.');
    }
  };

  const onTouchStart = (e) => { touchStartX.current = e.touches[0]?.clientX ?? null; };
  const onTouchEnd = (e) => {
    if (touchStartX.current == null || !item?.images?.length || item.images.length < 2) return;
    const dx = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
    if (Math.abs(dx) > 40) {
      setActive((i) => (i + (dx < 0 ? 1 : -1) + item.images.length) % item.images.length);
    }
    touchStartX.current = null;
  };

  const messageOwner = async () => {
    setMsgBusy(true);
    try {
      const conv = await startConversation(item._id);
      navigate(`/messages?c=${conv._id}`);
    } catch (e) {
      toast.error(parseError(e).message);
    } finally {
      setMsgBusy(false);
    }
  };

  useEffect(() => {
    setItem(null); setError(''); setActive(0); setMoreOwner([]); setSimilar([]);
    fetchItem(id).then((loaded) => {
      setItem(loaded);
      fetchItems({ owner: loaded.owner._id, limit: 4 })
        .then((res) => setMoreOwner((res.items || []).filter((x) => x._id !== loaded._id).slice(0, 3)))
        .catch(() => {});
      fetchItems({ category: loaded.category, limit: 4 })
        .then((res) => setSimilar((res.items || []).filter((x) => x._id !== loaded._id).slice(0, 3)))
        .catch(() => {});
    }).catch((e) => setError(e.response?.status === 404 ? 'notfound' : parseError(e).message));
  }, [id]);

  if (error === 'notfound') return <div className="container section"><EmptyState title="Item not found" text="It may have been removed by its owner." action={<Button to="/explore">Back to Explore</Button>} /></div>;
  if (error) return <div className="container section"><EmptyState title="Could not load this item" text={error} action={<Button onClick={() => navigate(0)}>Try again</Button>} /></div>;
  if (!item) return (
    <div className="container section details"><Skeleton height={380} /><div style={{ display: 'grid', gap: 12 }}><Skeleton height={28} width="70%" /><Skeleton height={16} /><Skeleton height={16} width="80%" /></div></div>
  );

  const isOwner = user && String(item.owner._id) === String(user._id);
  const free = !item.pricePerDay;

  const remove = async () => {
    try { await deleteItem(item._id); toast.success('Listing removed'); navigate('/dashboard'); }
    catch (e) { toast.error(parseError(e).message); }
  };

  return (
    <div className="container section" style={{ display: 'grid', gap: 36 }}>
      <div className="details">
        <div className="gallery">
          <div className="gallery-main card" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
            <ItemImage src={item.images[active]} alt={item.title} ratio="4 / 3" category={item.category} />
          </div>
          {item.images.length > 1 && (
            <div className="thumbs">
              {item.images.map((img, i) => (
                <button key={img} className={i === active ? 'thumb on' : 'thumb'} onClick={() => setActive(i)} aria-label={`Show photo ${i + 1}`}><ItemImage src={img} alt="" ratio="1 / 1" category={item.category} /></button>
              ))}
            </div>
          )}
        </div>

        <div className="info">
          <div className="info-top"><Badge tone="neutral">{item.category}</Badge><Badge tone={item.available ? 'success' : 'warning'}>{item.available ? 'Available' : item.onLoan ? 'On loan' : 'Unavailable'}</Badge></div>
          <div className="title-row">
            <h1>{item.title}</h1>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <Button size="sm" variant="ghost" onClick={shareLink} aria-label="Share listing link"><Share2 size={16} /></Button>
              <HeartButton itemId={item._id} />
            </div>
          </div>
        <p className="price">{free ? <Badge tone="success">Free to borrow</Badge> : <>₹{item.pricePerDay}<span> / day</span></>}</p>
        <p className="desc">{item.description}</p>

        <dl className="facts">
          <div><dt>Condition</dt><dd>{item.condition}</dd></div>
          <div><dt><MapPin size={14} /> Pickup</dt><dd>{item.location}</dd></div>
          <div><dt><CalendarDays size={14} /> Lending window</dt><dd>{fmt(item.availableFrom)} – {fmt(item.availableTo)}</dd></div>
        </dl>

        {item.instructions && (
          <div className="note card"><h2><Info size={16} /> Borrowing instructions</h2><p>{item.instructions}</p></div>
        )}

        <div className="owner card">
          <Avatar name={item.owner.name} src={assetUrl(item.owner.avatar)} size={48} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <Link to={`/users/${item.owner._id}`}><strong>{item.owner.name}</strong></Link>
            <p>{item.owner.department} · {item.owner.college}</p>
            <p>{item.owner.ratingCount ? <><Star size={13} fill="currentColor" /> {item.owner.ratingAvg.toFixed(1)} ({item.owner.ratingCount})</> : 'No reviews yet'}</p>
          </div>
          {user && !isOwner && !isAdmin && (
            <Button variant="secondary" size="sm" disabled={msgBusy} onClick={messageOwner}>
              <MessageSquare size={15} /> {msgBusy ? 'Opening…' : 'Message owner'}
            </Button>
          )}
        </div>

        <div className="action card">
          {isOwner || isAdmin ? (
            <>
              <p>{isOwner ? 'This is your listing.' : 'You are viewing as an admin.'}</p>
              <div className="action-row">
                {isOwner && <Button to={`/items/${item._id}/edit`} variant="secondary"><Pencil size={16} /> Edit</Button>}
                {!confirming
                  ? <Button variant="secondary" onClick={() => setConfirming(true)}><Trash2 size={16} /> Delete</Button>
                  : <><Button onClick={remove} style={{ background: 'var(--danger)' }}>Confirm delete</Button><Button variant="ghost" onClick={() => setConfirming(false)}>Cancel</Button></>}
              </div>
            </>
          ) : !user ? (
            <><p>Log in with your college account to borrow this item.</p><Button to="/login" state={{ from: `/items/${item._id}` }}>Log in</Button></>
          ) : (
            <RequestPanel item={item} />
          )}
        </div>
        {user && !isOwner && !isAdmin && <ReportForm itemId={item._id} />}
      </div>
      </div>

      {moreOwner.length > 0 && (
        <section>
          <h2 style={{ marginBottom: 14 }}>More from {item.owner.name}</h2>
          <div className="grid-items">{moreOwner.map((it) => <ItemCard key={it._id} item={it} />)}</div>
        </section>
      )}
      {similar.length > 0 && (
        <section>
          <h2 style={{ marginBottom: 14 }}>Similar items</h2>
          <div className="grid-items">{similar.map((it) => <ItemCard key={it._id} item={it} />)}</div>
        </section>
      )}
    </div>
  );
}
