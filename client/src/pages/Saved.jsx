import { useEffect, useState } from 'react';
import { fetchSaved } from '../api/community.js';
import { useWishlist } from '../context/WishlistContext.jsx';
import { parseError } from '../api/client.js';
import ItemGrid from '../components/items/ItemGrid.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Button from '../components/ui/Button.jsx';

export default function Saved() {
  const { ids } = useWishlist();
  const [state, setState] = useState({ items: [], loading: true, error: '' });
  useEffect(() => { fetchSaved().then((d) => setState({ items: d.items, loading: false, error: '' })).catch((e) => setState({ items: [], loading: false, error: parseError(e).message })); }, []);
  // Un-hearting an item removes it from this page immediately.
  const items = state.items.filter((i) => ids.has(String(i._id)));
  return (
    <div className="container section" style={{ paddingTop: 'var(--space-6)' }}>
      <h1 style={{ fontSize: '1.8rem', marginBottom: 'var(--space-4)' }}>Saved items</h1>
      {state.error ? <EmptyState title="Could not load saved items" text={state.error} />
        : !state.loading && items.length === 0 ? <EmptyState title="Nothing saved yet" text="Tap the heart on any item to keep it here for later." action={<Button to="/explore">Explore items</Button>} />
        : <ItemGrid items={items} loading={state.loading} count={4} />}
    </div>
  );
}
