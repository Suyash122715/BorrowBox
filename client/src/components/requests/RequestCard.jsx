import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarDays, MessageSquare, Phone, MapPin } from 'lucide-react';
import ItemImage from '../items/ItemImage.jsx';
import Badge from '../ui/Badge.jsx';
import Avatar from '../ui/Avatar.jsx';
import Button from '../ui/Button.jsx';
import { assetUrl } from '../../utils/assets.js';
import { fmtDay } from '../../utils/dates.js';
import { whatsappLink } from '../../utils/contact.js';
import { startConversation } from '../../api/conversations.js';
import { updateMeetup, requestExtension, decideExtension, saveConditionCheck } from '../../api/requests.js';
import { parseError } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import ReviewForm from './ReviewForm.jsx';
import './RequestCard.css';

const STATUS = {
  pending: { label: 'Pending', tone: 'warning' },
  approved: { label: 'Approved', tone: 'default' },
  rejected: { label: 'Rejected', tone: 'danger' },
  active: { label: 'Active', tone: 'success' },
  return_requested: { label: 'Return requested', tone: 'warning' },
  completed: { label: 'Completed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

const CONTACT_STATUSES = ['approved', 'active', 'return_requested'];

// Which buttons to show. This mirrors the server's rules, which remain the real enforcement.
export function actionsFor(role, status) {
  if (role === 'owner') {
    if (status === 'pending') return [['approve', 'Approve'], ['reject', 'Reject', 'secondary']];
    if (status === 'approved') return [['handover', 'Mark handed over'], ['cancel', 'Cancel', 'secondary']];
    if (status === 'active' || status === 'return_requested') return [['complete', 'Mark returned']];
  } else {
    if (status === 'pending' || status === 'approved') return [['cancel', 'Cancel request', 'secondary']];
    if (status === 'active') return [['request_return', 'I have returned it']];
  }
  return [];
}

// `role` is the viewer's role on this request: "owner" (incoming) or "borrower" (outgoing).
export default function RequestCard({ request, role, busyId, onAction, onReviewed }) {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [reviewing, setReviewing] = useState(false);
  const [chatBusy, setChatBusy] = useState(false);
  const [editingMeetup, setEditingMeetup] = useState(false);
  const [meetupPlace, setMeetupPlace] = useState(request.meetup?.place || request.item?.location || '');
  const [meetupTime, setMeetupTime] = useState(
    request.meetup?.time
      ? new Date(request.meetup.time).toISOString().slice(0, 16)
      : `${String(request.startDate).slice(0, 10)}T12:00`
  );
  const [meetupBusy, setMeetupBusy] = useState(false);
  const [extending, setExtending] = useState(false);
  const [extDate, setExtDate] = useState('');
  const [extReason, setExtReason] = useState('');
  const [extBusy, setExtBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [checkStage, setCheckStage] = useState(request.status === 'approved' ? 'handover' : 'return');
  const [checkNote, setCheckNote] = useState('');
  const [checkFiles, setCheckFiles] = useState([]);
  const [checkBusy, setCheckBusy] = useState(false);

  const { item, status } = request;
  const other = role === 'owner' ? request.borrower : request.owner; // the person on the other side
  const s = STATUS[status];
  const actions = actionsFor(role, status);
  const busy = busyId === request._id;
  const canReview = status === 'completed' && !request.reviewed;
  const showContact = CONTACT_STATUSES.includes(status);
  const waHref = showContact && request.otherContact?.phone ? whatsappLink(request.otherContact.phone, item?.title) : null;
  const meetup = request.meetup;
  const proposedByMe = meetup?.proposedBy && user && String(meetup.proposedBy) === String(user._id);

  const openChat = async () => {
    if (!item?._id) return;
    setChatBusy(true);
    try {
      const conv = await startConversation(item._id, request._id);
      navigate(`/messages?c=${conv._id}`);
    } catch (e) {
      toast.error(parseError(e).message);
    } finally {
      setChatBusy(false);
    }
  };

  const proposeMeetup = async (e) => {
    e.preventDefault();
    setMeetupBusy(true);
    try {
      await updateMeetup(request._id, { action: 'propose', place: meetupPlace, time: new Date(meetupTime).toISOString() });
      toast.success('Meet-up proposal sent');
      setEditingMeetup(false);
      onReviewed?.();
    } catch (err) {
      toast.error(parseError(err).message);
    } finally {
      setMeetupBusy(false);
    }
  };

  const acceptMeetup = async () => {
    setMeetupBusy(true);
    try {
      await updateMeetup(request._id, { action: 'accept' });
      toast.success('Meet-up accepted');
      onReviewed?.();
    } catch (err) {
      toast.error(parseError(err).message);
    } finally {
      setMeetupBusy(false);
    }
  };

  const submitExtension = async (e) => {
    e.preventDefault();
    setExtBusy(true);
    try {
      await requestExtension(request._id, { newEndDate: extDate, reason: extReason });
      toast.success('Extension request sent');
      setExtending(false);
      setExtDate('');
      setExtReason('');
      onReviewed?.();
    } catch (err) {
      toast.error(parseError(err).message);
    } finally {
      setExtBusy(false);
    }
  };

  const handleExtensionDecision = async (decision) => {
    setExtBusy(true);
    try {
      await decideExtension(request._id, decision);
      toast.success(decision === 'approve' ? 'Extension approved' : 'Extension declined');
      onReviewed?.();
    } catch (err) {
      toast.error(parseError(err).message);
    } finally {
      setExtBusy(false);
    }
  };

  const submitCondition = async (e) => {
    e.preventDefault();
    setCheckBusy(true);
    try {
      const fd = new FormData();
      fd.append('stage', checkStage);
      fd.append('note', checkNote);
      checkFiles.forEach((f) => fd.append('photos', f));
      await saveConditionCheck(request._id, fd);
      toast.success('Condition check saved');
      setChecking(false);
      setCheckNote('');
      setCheckFiles([]);
      onReviewed?.();
    } catch (err) {
      toast.error(parseError(err).message);
    } finally {
      setCheckBusy(false);
    }
  };

  const hasChecks = Boolean(
    request.handoverCheck?.note || request.handoverCheck?.photos?.length ||
    request.returnCheck?.note || request.returnCheck?.photos?.length
  );
  const canLogCheck = ['approved', 'active', 'return_requested', 'completed'].includes(status);

  return (
    <div className="card req">
      <div className="req-thumb"><ItemImage src={item?.images?.[0]} alt="" ratio="1 / 1" category={item?.category} /></div>
      <div className="req-body">
        <div className="req-top">
          {item ? <Link to={`/items/${item._id}`}><strong>{item.title}</strong></Link> : <strong>Removed item</strong>}
          <Badge tone={s.tone}>{s.label}</Badge>
          {request.isOverdue && <Badge tone="danger">Overdue by {request.overdueDays} day{request.overdueDays > 1 ? 's' : ''}</Badge>}
        </div>
        <p className="req-meta"><CalendarDays size={14} /> {fmtDay(request.startDate)} – {fmtDay(request.endDate)} · {request.days} day{request.days > 1 ? 's' : ''} · {request.pricePerDay ? `₹${request.total}` : 'Free'}</p>
        <p className="req-meta"><Avatar name={other?.name || '?'} src={assetUrl(other?.avatar)} size={20} /> {role === 'owner' ? 'Requested by' : 'Owner'} {other?.name}</p>
        {request.message && role === 'owner' && <p className="req-msg">“{request.message}”</p>}

        {showContact && request.otherContact?.phone && (
          <div className="req-contact">
            <span><Phone size={13} /> {request.otherContact.phone}</span>
            {waHref && <a className="btn btn-secondary btn-sm" href={waHref} target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a>}
          </div>
        )}

        {showContact && (
          <div className="req-meetup">
            {meetup && meetup.status !== 'none' ? (
              <span className="req-meta">
                <MapPin size={13} /> Meet-up ({meetup.status}): <strong>{meetup.place}</strong>
                {meetup.time && <> · {new Date(meetup.time).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</>}
              </span>
            ) : (
              <span className="req-meta"><MapPin size={13} /> No meet-up scheduled yet.</span>
            )}
            <div className="req-meetup-actions">
              {meetup?.status === 'proposed' && !proposedByMe && (
                <Button size="sm" disabled={meetupBusy} onClick={acceptMeetup}>Accept meet-up</Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => setEditingMeetup((v) => !v)}>
                {meetup?.status === 'proposed' ? 'Suggest another' : meetup?.status === 'accepted' ? 'Change meet-up' : 'Set meet-up'}
              </Button>
            </div>
          </div>
        )}

        {request.extension?.status === 'pending' && (
          <div className="req-ext">
            <span className="req-meta">
              Extension requested until <strong>{fmtDay(request.extension.requestedEndDate)}</strong>
              {request.extension.reason && <> — “{request.extension.reason}”</>}
            </span>
            {role === 'owner' && (
              <div className="req-meetup-actions">
                <Button size="sm" disabled={extBusy} onClick={() => handleExtensionDecision('approve')}>Approve ext.</Button>
                <Button size="sm" variant="secondary" disabled={extBusy} onClick={() => handleExtensionDecision('decline')}>Decline</Button>
              </div>
            )}
          </div>
        )}

        {hasChecks && (
          <div className="req-checks">
            {['handover', 'return'].map((st) => {
              const chk = st === 'handover' ? request.handoverCheck : request.returnCheck;
              if (!chk?.note && !chk?.photos?.length) return null;
              return (
                <div key={st} className="req-check-col">
                  <strong>{st === 'handover' ? 'Handover condition' : 'Return condition'}</strong>
                  {chk.note && <p className="small">{chk.note}</p>}
                  {chk.photos?.length > 0 && (
                    <div className="req-check-photos">
                      {chk.photos.map((p, i) => <img key={i} src={assetUrl(p)} alt={`${st} photo ${i + 1}`} />)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="req-actions">
        {item && (
          <Button size="sm" variant="secondary" disabled={chatBusy} onClick={openChat}>
            <MessageSquare size={14} /> {chatBusy ? 'Opening…' : 'Chat'}
          </Button>
        )}
        {role === 'borrower' && status === 'active' && request.extension?.status !== 'pending' && (
          <Button size="sm" variant="ghost" onClick={() => setExtending((v) => !v)}>Extend loan</Button>
        )}
        {canLogCheck && (
          <Button size="sm" variant="ghost" onClick={() => setChecking((v) => !v)}>Condition note</Button>
        )}
        {status === 'completed' && (
          request.reviewed ? <Badge tone="success">Reviewed</Badge> : !reviewing && <Button size="sm" onClick={() => setReviewing(true)}>Leave a review</Button>
        )}
        {actions.map(([action, label, variant]) => (
          <Button key={action} size="sm" variant={variant || 'primary'} disabled={busy} onClick={() => onAction(request._id, action)}>{label}</Button>
        ))}
      </div>

      {editingMeetup && showContact && (
        <form className="meetup-form" onSubmit={proposeMeetup}>
          <input
            value={meetupPlace}
            onChange={(e) => setMeetupPlace(e.target.value)}
            placeholder="Meet-up place (e.g. Main Library)"
            required
            maxLength={140}
          />
          <input
            type="datetime-local"
            value={meetupTime}
            onChange={(e) => setMeetupTime(e.target.value)}
            required
          />
          <Button type="submit" size="sm" disabled={meetupBusy}>{meetupBusy ? 'Saving…' : 'Propose'}</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setEditingMeetup(false)}>Cancel</Button>
        </form>
      )}

      {extending && (
        <form className="meetup-form" onSubmit={submitExtension}>
          <input
            type="date"
            value={extDate}
            min={new Date(new Date(request.endDate).getTime() + 864e5).toISOString().slice(0, 10)}
            onChange={(e) => setExtDate(e.target.value)}
            required
            aria-label="New end date"
          />
          <input
            value={extReason}
            onChange={(e) => setExtReason(e.target.value)}
            placeholder="Reason (optional)"
            maxLength={300}
          />
          <Button type="submit" size="sm" disabled={extBusy}>{extBusy ? 'Sending…' : 'Request extension'}</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setExtending(false)}>Cancel</Button>
        </form>
      )}

      {checking && (
        <form className="meetup-form" onSubmit={submitCondition}>
          <select value={checkStage} onChange={(e) => setCheckStage(e.target.value)} aria-label="Condition stage">
            <option value="handover">Handover</option>
            <option value="return">Return</option>
          </select>
          <input
            value={checkNote}
            onChange={(e) => setCheckNote(e.target.value)}
            placeholder="Short condition note (max 400 chars)"
            maxLength={400}
          />
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={(e) => setCheckFiles(Array.from(e.target.files || []).slice(0, 3))}
            aria-label="Condition photos (up to 3)"
          />
          <Button type="submit" size="sm" disabled={checkBusy}>{checkBusy ? 'Saving…' : 'Save check'}</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setChecking(false)}>Cancel</Button>
        </form>
      )}

      {canReview && reviewing && <ReviewForm requestId={request._id} personName={other?.name} onDone={() => { setReviewing(false); onReviewed?.(); }} />}
    </div>
  );
}
