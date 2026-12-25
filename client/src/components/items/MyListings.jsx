import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Trash2 } from 'lucide-react';
import { fetchMyItems, deleteItem } from '../../api/items.js';
import { parseError } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import ItemImage from './ItemImage.jsx';
import Badge from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import Skeleton from '../ui/Skeleton.jsx';

export default function MyListings() {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [confirmId, setConfirmId] = useState(null);

  useEffect(() => { fetchMyItems().then(setItems).catch((e) => setError(parseError(e).message)); }, []);

  const remove = async (id) => {
    try { await deleteItem(id); setItems((list) => list.filter((i) => i._id !== id)); setConfirmId(null); toast.success('Listing removed'); }
    catch (e) { toast.error(parseError(e).message); }
  };

  if (error) return <EmptyState title="Could not load your listings" text={error} />;
  if (!items) return <div style={{ display: 'grid', gap: 10 }}><Skeleton height={72} /><Skeleton height={72} /></div>;
  if (!items.length) return <EmptyState title="You have not listed anything yet" text="Lend something you rarely use and help a classmate." action={<Button to="/items/new">List your first item</Button>} />;

  return (
    <div className="my-listings">
      {items.map((it) => (
        <div className="card my-row" key={it._id}>
          <div className="my-thumb"><ItemImage src={it.images[0]} alt="" ratio="1 / 1" category={it.category} /></div>
          <div className="my-info">
            <Link to={`/items/${it._id}`}><strong>{it.title}</strong></Link>
            <span>{it.category} · {it.pricePerDay ? `₹${it.pricePerDay}/day` : 'Free'}</span>
          </div>
          <Badge tone={it.available ? 'success' : 'warning'}>{it.available ? 'Available' : it.onLoan ? 'On loan' : 'Paused or expired'}</Badge>
          <div className="my-actions">
            <Button to={`/items/${it._id}/edit`} variant="secondary" size="sm"><Pencil size={14} /> Edit</Button>
            {confirmId === it._id
              ? <><Button size="sm" style={{ background: 'var(--danger)' }} onClick={() => remove(it._id)}>Confirm</Button><Button size="sm" variant="ghost" onClick={() => setConfirmId(null)}>Cancel</Button></>
              : <Button size="sm" variant="ghost" onClick={() => setConfirmId(it._id)} aria-label={`Delete ${it.title}`}><Trash2 size={14} /></Button>}
          </div>
        </div>
      ))}
    </div>
  );
}
