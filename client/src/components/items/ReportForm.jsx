import { useState } from 'react';
import { Flag } from 'lucide-react';
import { postReport } from '../../api/community.js';
import { parseError } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import Button from '../ui/Button.jsx';

const REASONS = [['inappropriate', 'Inappropriate content'], ['misleading', 'Misleading or fake'], ['suspicious', 'Suspicious listing'], ['prohibited', 'Prohibited item'], ['other', 'Something else']];

export default function ReportForm({ itemId }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (done) return <p className="muted-note">Thanks. Your report was sent to the admins.</p>;
  if (!open) return <button type="button" className="report-link" onClick={() => setOpen(true)}><Flag size={14} /> Report this listing</button>;

  const submit = async (e) => {
    e.preventDefault();
    if (!reason) { setError('Choose a reason'); return; }
    setBusy(true); setError('');
    try { await postReport({ itemId, reason, details }); toast.success('Report sent'); setDone(true); }
    catch (err) { setError(parseError(err).message); if (err.response?.status === 409) setDone(true); }
    finally { setBusy(false); }
  };

  return (
    <form className="report-form card" onSubmit={submit} noValidate>
      <strong>Report this listing</strong>
      <select value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Reason"><option value="">Select a reason</option>{REASONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      <textarea rows={2} maxLength={500} placeholder="Add details (optional)" value={details} onChange={(e) => setDetails(e.target.value)} aria-label="Details" />
      {error && <span className="field-error" role="alert">{error}</span>}
      <div style={{ display: 'flex', gap: 8 }}><Button size="sm" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send report'}</Button><Button size="sm" variant="ghost" type="button" onClick={() => setOpen(false)}>Cancel</Button></div>
    </form>
  );
}
