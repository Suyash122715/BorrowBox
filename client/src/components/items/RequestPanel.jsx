import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createRequest } from '../../api/requests.js';
import { parseError } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { dayStr, daysBetween, fmtDay } from '../../utils/dates.js';
import AvailabilityCalendar from './AvailabilityCalendar.jsx';
import Button from '../ui/Button.jsx';

// Shown to logged-in students who do not own the item: pick dates, add a note, send.
export default function RequestPanel({ item, onRequested }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [range, setRange] = useState({ start: '', end: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!item.available) {
    return <p className="muted-note">{item.onLoan ? 'This item is currently lent out.' : 'This item is not open for borrowing right now.'} Check back soon.</p>;
  }

  const days = range.start && range.end ? daysBetween(range.start, range.end) : 0;

  const submit = async (e) => {
    e.preventDefault();
    if (!range.start || !range.end) { setError('Choose a start and an end date on the calendar'); return; }
    setBusy(true); setError('');
    try {
      await createRequest({ itemId: item._id, startDate: range.start, endDate: range.end, message });
      toast.success('Request sent to the owner');
      onRequested?.();
      navigate('/dashboard');
    } catch (err) {
      const { message: m, fields } = parseError(err);
      setError(fields.startDate || fields.endDate || m);
    } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="request-form" noValidate>
      <h2>Request to borrow</h2>
      <AvailabilityCalendar from={dayStr(item.availableFrom)} to={dayStr(item.availableTo)} booked={item.bookedRanges} value={range} onChange={setRange} />
      <p className="range-summary" aria-live="polite">
        {days ? <>{fmtDay(range.start)} – {fmtDay(range.end)} · {days} day{days > 1 ? 's' : ''}{item.pricePerDay ? ` · ₹${days * item.pricePerDay} total` : ' · Free'}</> : range.start ? 'Now choose the end date' : 'Select your start date'}
      </p>
      <div className="field">
        <label htmlFor="message">Message to the owner (optional)</label>
        <textarea id="message" rows={2} maxLength={300} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Say hello and mention when you can pick it up" />
      </div>
      {error && <span className="field-error" role="alert">{error}</span>}
      <Button type="submit" disabled={busy || !days} size="lg">{busy ? 'Sending…' : 'Send borrow request'}</Button>
    </form>
  );
}
