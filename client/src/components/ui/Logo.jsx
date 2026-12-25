import { Link } from 'react-router-dom';
import { Package } from 'lucide-react';

export default function Logo({ light = false }) {
  return (
    <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: '1.2rem', color: light ? '#fff' : 'var(--primary)' }}>
      <span style={{ background: 'var(--primary)', color: '#fff', padding: 6, borderRadius: 8, display: 'grid', placeItems: 'center', border: light ? '1px solid rgba(255,255,255,.25)' : 'none' }}>
        <Package size={18} />
      </span>
      BorrowBox
    </Link>
  );
}
