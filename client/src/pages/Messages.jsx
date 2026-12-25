import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Flag, Send, ShieldBan, Phone, MapPin } from 'lucide-react';
import {
  fetchConversations,
  fetchMessages,
  sendMessage,
  markConversationRead,
  reportConversation,
} from '../api/conversations.js';
import { blockUser } from '../api/community.js';
import { parseError } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { assetUrl } from '../utils/assets.js';
import { whatsappLink } from '../utils/contact.js';
import Avatar from '../components/ui/Avatar.jsx';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';
import './Messages.css';

const fmtTime = (d) => new Date(d).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
const fmtShortDate = (d) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

const REPORT_OPTIONS = [
  ['harassment', 'Harassment or abuse'],
  ['spam', 'Spam or off-platform promo'],
  ['inappropriate', 'Inappropriate messages'],
  ['suspicious', 'Suspicious or scam attempt'],
  ['other', 'Other'],
];

export default function Messages() {
  const { user } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const activeId = params.get('c') || '';

  const [convs, setConvs] = useState(null);
  const [listError, setListError] = useState('');
  const [thread, setThread] = useState(null); // { conversation, messages }
  const [threadLoading, setThreadLoading] = useState(false);
  const [threadError, setThreadError] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reportReason, setReportReason] = useState('harassment');
  const [reportDetails, setReportDetails] = useState('');
  const [reportBusy, setReportBusy] = useState(false);

  const endRef = useRef(null);
  const lastCursorRef = useRef(null);

  const loadList = useCallback(() => {
    return fetchConversations()
      .then((rows) => { setConvs(rows); setListError(''); })
      .catch((e) => setListError(parseError(e).message));
  }, []);

  useEffect(() => { loadList(); }, [loadList]);

  const loadThread = useCallback((id, incremental = false) => {
    if (!id) return Promise.resolve();
    if (!incremental) { setThreadLoading(true); setThreadError(''); lastCursorRef.current = null; }
    const after = incremental ? lastCursorRef.current : null;
    return fetchMessages(id, after)
      .then((data) => {
        setThread((prev) => {
          if (incremental && prev && prev.conversation?._id === id) {
            const seen = new Set(prev.messages.map((m) => m._id));
            const merged = [...prev.messages, ...data.messages.filter((m) => !seen.has(m._id))];
            if (merged.length) lastCursorRef.current = merged[merged.length - 1].createdAt;
            return { conversation: data.conversation, messages: merged };
          }
          if (data.messages.length) lastCursorRef.current = data.messages[data.messages.length - 1].createdAt;
          return data;
        });
        setThreadError('');
        markConversationRead(id)
          .then(() => {
            window.dispatchEvent(new Event('messages:changed'));
            setConvs((prev) => prev ? prev.map((c) => c._id === id ? { ...c, unreadCount: 0 } : c) : prev);
          })
          .catch(() => {});
      })
      .catch((e) => { if (!incremental) setThreadError(parseError(e).message); })
      .finally(() => { if (!incremental) setThreadLoading(false); });
  }, []);

  useEffect(() => {
    if (!activeId) { setThread(null); setReporting(false); return; }
    loadThread(activeId, false);
  }, [activeId, loadThread]);

  // Poll every 5 seconds while a thread is open and the tab is visible.
  useEffect(() => {
    if (!activeId) return undefined;
    const timer = setInterval(() => {
      if (!document.hidden) loadThread(activeId, true);
    }, 5000);
    const onVis = () => { if (!document.hidden) loadThread(activeId, true); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onVis); };
  }, [activeId, loadThread]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [thread?.messages?.length]);

  const selectConv = (id) => {
    setReporting(false);
    setParams(id ? { c: id } : {});
  };

  const onSend = async (e) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || !activeId) return;
    setSending(true);
    try {
      const msg = await sendMessage(activeId, clean);
      setText('');
      setThread((prev) => {
        if (!prev) return prev;
        lastCursorRef.current = msg.createdAt;
        return { ...prev, messages: [...prev.messages, msg] };
      });
      loadList();
    } catch (err) {
      toast.error(parseError(err).message);
    } finally {
      setSending(false);
    }
  };

  const onBlock = async () => {
    const other = thread?.conversation?.otherUser;
    if (!other) return;
    try {
      await blockUser(other._id);
      toast.success(`${other.name} blocked. They cannot message you or request your items.`);
    } catch (err) {
      toast.error(parseError(err).message);
    }
  };

  const onReport = async (e) => {
    e.preventDefault();
    if (!activeId) return;
    setReportBusy(true);
    try {
      await reportConversation(activeId, { reason: reportReason, details: reportDetails });
      toast.success('Conversation reported to admins with the last 20 messages.');
      setReporting(false);
      setReportDetails('');
    } catch (err) {
      toast.error(parseError(err).message);
    } finally {
      setReportBusy(false);
    }
  };

  const conv = thread?.conversation;
  const other = conv?.otherUser;
  const req = conv?.request;
  const waHref = conv?.otherContact?.phone ? whatsappLink(conv.otherContact.phone, conv.item?.title) : null;

  return (
    <div className="container section messages-page">
      <div className="messages-head">
        <div>
          <p className="eyebrow">Inbox</p>
          <h1>Messages</h1>
        </div>
      </div>

      {listError && (
        <EmptyState title="Could not load conversations" text={listError} action={<Button onClick={loadList}>Try again</Button>} />
      )}

      <div className={`card messages-shell ${activeId ? 'has-active' : ''}`}>
        <aside className="conv-list" aria-label="Conversations">
          {!convs && !listError && (
            <div style={{ padding: 12, display: 'grid', gap: 10 }}>
              <Skeleton height={56} /><Skeleton height={56} /><Skeleton height={56} />
            </div>
          )}
          {convs && convs.length === 0 && (
            <div className="thread-empty">
              <div>
                <p><strong>No conversations yet</strong></p>
                <p className="small">Click &ldquo;Message owner&rdquo; on any listing or &ldquo;Chat&rdquo; on a request to start talking.</p>
              </div>
            </div>
          )}
          {convs && convs.map((c) => (
            <button
              key={c._id}
              type="button"
              className={`conv-item ${c._id === activeId ? 'active' : ''}`}
              onClick={() => selectConv(c._id)}
            >
              <Avatar name={c.otherUser?.name || '?'} src={assetUrl(c.otherUser?.avatar)} size={38} />
              <div className="conv-meta">
                <div className="conv-row">
                  <strong>{c.otherUser?.name || 'User'}</strong>
                  <span className="small muted">{c.lastMessageAt ? fmtShortDate(c.lastMessageAt) : ''}</span>
                </div>
                <div className="conv-item-title">{c.item?.title || 'Listing'}</div>
                <div className="conv-row">
                  <span className="conv-preview">{c.lastMessageText || 'No messages yet'}</span>
                  {c.unreadCount > 0 && <span className="conv-unread" aria-label={`${c.unreadCount} unread`}>{c.unreadCount}</span>}
                </div>
              </div>
            </button>
          ))}
        </aside>

        <section className="thread-pane" aria-label="Message thread">
          {!activeId ? (
            <div className="thread-empty"><p>Select a conversation to view messages.</p></div>
          ) : threadLoading ? (
            <div style={{ padding: 16, display: 'grid', gap: 10 }}><Skeleton height={44} /><Skeleton height={160} /></div>
          ) : threadError ? (
            <div className="thread-empty"><EmptyState title="Could not open chat" text={threadError} action={<Button onClick={() => loadThread(activeId, false)}>Retry</Button>} /></div>
          ) : conv && (
            <>
              <div className="thread-head">
                <div className="thread-head-left">
                  <Button variant="ghost" size="sm" className="thread-back" onClick={() => selectConv('')} aria-label="Back to conversations">
                    <ArrowLeft size={16} />
                  </Button>
                  <Avatar name={other?.name || '?'} src={assetUrl(other?.avatar)} size={34} />
                  <div style={{ minWidth: 0 }}>
                    <Link to={other?._id ? `/users/${other._id}` : '#'}><strong>{other?.name || 'User'}</strong></Link>
                    <div className="small muted">
                      {conv.item ? <Link to={`/items/${conv.item._id}`}>{conv.item.title}</Link> : 'Listing'}
                    </div>
                  </div>
                </div>
                <div className="thread-head-actions">
                  {req?.status && <Badge tone={conv.readOnly ? 'neutral' : 'default'}>{req.status.replace('_', ' ')}</Badge>}
                  <Button variant="ghost" size="sm" onClick={() => setReporting((r) => !r)} aria-label="Report conversation">
                    <Flag size={15} /> Report
                  </Button>
                  <Button variant="ghost" size="sm" onClick={onBlock} aria-label="Block user">
                    <ShieldBan size={15} /> Block
                  </Button>
                </div>
              </div>

              {(conv.otherContact?.phone || (req?.meetup && req.meetup.status !== 'none')) && (
                <div className="thread-banner">
                  {req?.meetup && req.meetup.status !== 'none' && (
                    <span><MapPin size={14} style={{ verticalAlign: 'middle' }} /> Meet-up ({req.meetup.status}): <strong>{req.meetup.place}</strong>{req.meetup.time ? ` · ${fmtShortDate(req.meetup.time)} ${fmtTime(req.meetup.time)}` : ''}</span>
                  )}
                  {conv.otherContact?.phone && (
                    <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
                      <Phone size={14} /> {conv.otherContact.phone}
                      {waHref && <a className="btn btn-secondary btn-sm" href={waHref} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
                    </span>
                  )}
                </div>
              )}

              <div className="thread-body">
                {thread.messages.length === 0 ? (
                  <p className="muted small" style={{ textAlign: 'center', margin: 'auto' }}>Say hello to start coordinating.</p>
                ) : thread.messages.map((m) => {
                  if (m.kind === 'system') {
                    return <div key={m._id} className="msg-system">{m.text}</div>;
                  }
                  const mine = String(m.sender) === String(user._id);
                  return (
                    <div key={m._id} className={`msg-row ${mine ? 'mine' : 'theirs'}`}>
                      <div className="msg-bubble">{m.text}</div>
                      <span className="msg-time">{fmtTime(m.createdAt)}</span>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>

              {reporting && (
                <form className="thread-report" onSubmit={onReport}>
                  <strong>Report this conversation</strong>
                  <p className="small muted">The last 20 messages will be attached so an admin can review it.</p>
                  <div className="thread-report-row">
                    <select value={reportReason} onChange={(e) => setReportReason(e.target.value)} aria-label="Report reason">
                      {REPORT_OPTIONS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                    </select>
                    <input
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                      placeholder="Optional details..."
                      maxLength={500}
                      style={{ flex: 1, minWidth: 160, padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)' }}
                    />
                    <Button type="submit" size="sm" disabled={reportBusy}>{reportBusy ? 'Sending…' : 'Submit report'}</Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setReporting(false)}>Cancel</Button>
                  </div>
                </form>
              )}

              {conv.readOnly ? (
                <div className="thread-readonly">This request is closed, so the chat is read-only. History remains visible.</div>
              ) : (
                <form className="thread-compose" onSubmit={onSend}>
                  <input
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Write a message (max 1000 characters)…"
                    maxLength={1000}
                    aria-label="Message text"
                  />
                  <Button type="submit" size="sm" disabled={sending || !text.trim()}>
                    <Send size={15} /> Send
                  </Button>
                </form>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
