import { useState } from 'react';
import { postReview } from '../../api/community.js';
import { parseError } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import Stars from '../ui/Stars.jsx';
import Button from '../ui/Button.jsx';

// Inline review form for a completed transaction. Server enforces one review per person.
export default function ReviewForm({ requestId, personName, onDone }) {
  const toast = useToast();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!rating) { setError('Choose a star rating'); return; }
    setBusy(true); setError('');
    try { await postReview({ requestId, rating, comment }); toast.success('Thanks for your review'); onDone(); }
    catch (err) { const m = parseError(err).message; setError(m); if (err.response?.status === 409) onDone(); }
    finally { setBusy(false); }
  };

  return (
    <form className="review-form" onSubmit={submit} noValidate>
      <strong>How was your experience with {personName}?</strong>
      <Stars value={rating} onChange={setRating} size={24} />
      <textarea rows={2} maxLength={500} placeholder="Optional comment" value={comment} onChange={(e) => setComment(e.target.value)} aria-label="Review comment" />
      {error && <span className="field-error" role="alert">{error}</span>}
      <div style={{ display: 'flex', gap: 8 }}><Button size="sm" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Submit review'}</Button><Button size="sm" variant="ghost" type="button" onClick={onDone}>Not now</Button></div>
    </form>
  );
}
