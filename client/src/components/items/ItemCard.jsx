import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import ItemImage from './ItemImage.jsx';
import Badge from '../ui/Badge.jsx';
import Avatar from '../ui/Avatar.jsx';
import HeartButton from './HeartButton.jsx';
import { assetUrl } from '../../utils/assets.js';
import './ItemCard.css';

// Reusable marketplace card. `item` shape matches the Item model planned in Stage 3.
export default function ItemCard({ item, layout = 'grid' }) {
  const { _id, title, category, condition, pricePerDay, images = [], owner = {}, location, available } = item;
  const ownerName = owner.name || 'Student';
  const free = !pricePerDay;
  return (
    <article className={`item-card card ${layout === 'list' ? 'list' : ''}`}>
      <div className="item-card-media">
        <Link to={`/items/${_id}`} aria-label={`View ${title}`}><ItemImage src={images[0]} alt={title} category={category} /></Link>
        <HeartButton itemId={_id} />
        <span className={`item-avail ${available ? 'on' : 'off'}`}>{available ? 'Available' : item.onLoan ? 'On loan' : 'Unavailable'}</span>
      </div>
      <div className="item-card-body">
        <div className="item-card-row">
          <Badge tone="neutral">{category}</Badge>
          <span className="item-price">{free ? <Badge tone="success">Free</Badge> : `₹${pricePerDay}/day`}</span>
        </div>
        <h3>{title}</h3>
        <p className="item-meta">{condition} <span aria-hidden="true">·</span> <MapPin size={13} /> {location}</p>
        <div className="item-card-foot">
          <span className="item-owner"><Avatar name={ownerName} src={assetUrl(owner.avatar)} size={26} /> {ownerName}</span>
          <Link to={`/items/${_id}`} className="btn btn-secondary btn-sm">View details</Link>
        </div>
      </div>
    </article>
  );
}
