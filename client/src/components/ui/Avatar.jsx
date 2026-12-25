// Shows a profile picture, or initials on a brand-colored circle when no image exists.
export default function Avatar({ name = '?', src, size = 28 }) {
  const initials = name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  const style = { width: size, height: size, borderRadius: '50%', flexShrink: 0 };
  if (src) return <img src={src} alt={name} style={{ ...style, objectFit: 'cover' }} />;
  return (
    <span style={{ ...style, display: 'inline-grid', placeItems: 'center', background: 'var(--accent-ink)', color: '#fff', fontWeight: 700, fontSize: size * 0.4 }} aria-label={name}>
      {initials}
    </span>
  );
}
