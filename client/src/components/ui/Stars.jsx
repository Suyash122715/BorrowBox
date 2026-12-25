import { Star } from 'lucide-react';

// Read-only stars when `onChange` is absent, otherwise a 1-5 picker (keyboard friendly buttons).
export default function Stars({ value = 0, onChange, size = 16 }) {
  return (
    <span className="stars" role={onChange ? 'radiogroup' : 'img'} aria-label={onChange ? 'Rating' : `${value} out of 5 stars`} style={{ display: 'inline-flex', gap: 2 }}>
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = n <= Math.round(value);
        const icon = <Star size={size} fill={filled ? 'var(--warning)' : 'none'} color={filled ? 'var(--warning)' : '#b8bacb'} />;
        return onChange
          ? <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => onChange(n)} style={{ border: 0, background: 'none', padding: 2, cursor: 'pointer', display: 'grid' }}>{icon}</button>
          : <span key={n} style={{ display: 'grid' }}>{icon}</span>;
      })}
    </span>
  );
}
