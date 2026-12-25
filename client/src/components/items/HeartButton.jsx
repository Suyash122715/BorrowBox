import { Heart } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useWishlist } from '../../context/WishlistContext.jsx';

// Save/unsave toggle. Logged-out visitors are sent to log in first.
export default function HeartButton({ itemId, className = '' }) {
  const { user } = useAuth();
  const { isSaved, toggle } = useWishlist();
  const navigate = useNavigate();
  const saved = isSaved(itemId);
  const onClick = (e) => {
    e.preventDefault(); e.stopPropagation();
    if (!user) return navigate('/login', { state: { from: `/items/${itemId}` } });
    toggle(itemId);
  };
  return (
    <button type="button" className={`heart ${saved ? 'on' : ''} ${className}`} onClick={onClick} aria-pressed={saved} aria-label={saved ? 'Remove from saved items' : 'Save item'}>
      <Heart size={18} fill={saved ? 'currentColor' : 'none'} />
    </button>
  );
}
