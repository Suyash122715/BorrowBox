import { useState } from 'react';
import { ICONS } from '../../utils/icons.js';
import { CATEGORY_ICONS } from '../../utils/constants.js';
import { assetUrl } from '../../utils/assets.js';

// Soft tint per category so the fallback panel still feels designed, not broken.
const TINTS = { Books: '#efe9ff', Electronics: '#e5f0ff', 'Academic Tools': '#e6f6ee', Sports: '#fff0e0', Accessories: '#fde8ef', Other: '#ececf4' };

// Photo with a consistent fallback (category icon on a tinted panel) if the image is missing or fails to load.
export default function ItemImage({ src, alt, ratio = '4 / 3', category }) {
  const [failed, setFailed] = useState(false);
  const box = { aspectRatio: ratio, width: '100%', borderRadius: 'inherit', overflow: 'hidden' };
  if (!src || failed) {
    const Icon = ICONS[CATEGORY_ICONS[category]] || ICONS.Shapes;
    return (
      <div style={{ ...box, background: TINTS[category] || TINTS.Other, display: 'grid', placeItems: 'center', color: 'var(--accent-600)' }} role="img" aria-label={alt || 'No photo available'}>
        <Icon size={32} strokeWidth={1.6} />
      </div>
    );
  }
  return <img src={assetUrl(src)} alt={alt} loading="lazy" onError={() => setFailed(true)} style={{ ...box, background: '#ececf4', objectFit: 'cover' }} />;
}
