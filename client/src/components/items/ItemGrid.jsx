import './ItemGrid.css';
import ItemCard from './ItemCard.jsx';
import Skeleton from '../ui/Skeleton.jsx';

export function ItemSkeleton({ layout = 'grid' }) {
  return (
    <div className={`card item-skel ${layout}`} aria-hidden="true">
      <Skeleton height={layout === 'list' ? 160 : 170} style={{ borderRadius: 0 }} />
      <div style={{ padding: 16, display: 'grid', gap: 10, flex: 1 }}>
        <Skeleton height={14} width="40%" /><Skeleton height={20} /><Skeleton height={14} width="70%" />
      </div>
    </div>
  );
}

// Renders loading skeletons, or the cards, in grid or list layout.
export default function ItemGrid({ items, loading, layout = 'grid', count = 8 }) {
  const cls = layout === 'list' ? 'items-list' : 'items-grid';
  if (loading) return <div className={cls}>{Array.from({ length: count }, (_, i) => <ItemSkeleton key={i} layout={layout} />)}</div>;
  return <div className={cls}>{items.map((it) => <ItemCard key={it._id} item={it} layout={layout} />)}</div>;
}
