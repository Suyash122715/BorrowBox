import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { fetchNotifications, markNotificationRead, markAllNotificationsRead } from '../api/community.js';
import { parseError } from '../api/client.js';
import EmptyState from '../components/ui/EmptyState.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';
import Button from '../components/ui/Button.jsx';
import './Notifications.css';

const ago = (d) => {
  const m = Math.round((Date.now() - new Date(d)) / 60000);
  if (m < 1) return 'just now'; if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h} h ago`;
  return new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};
const changed = () => window.dispatchEvent(new Event('notifications:changed')); // refreshes the navbar badge

export default function Notifications() {
  const [state, setState] = useState({ list: null, unread: 0, error: '' });
  useEffect(() => { fetchNotifications().then((d) => setState({ list: d.notifications, unread: d.unread, error: '' })).catch((e) => setState({ list: [], unread: 0, error: parseError(e).message })); }, []);

  const open = (n) => {
    if (n.read) return;
    setState((s) => ({ ...s, list: s.list.map((x) => (x._id === n._id ? { ...x, read: true } : x)), unread: Math.max(0, s.unread - 1) }));
    markNotificationRead(n._id).then(changed).catch(() => {});
  };
  const readAll = () => {
    setState((s) => ({ ...s, list: s.list.map((x) => ({ ...x, read: true })), unread: 0 }));
    markAllNotificationsRead().then(changed).catch(() => {});
  };
  const { list, unread, error } = state;

  return (
    <div className="container section notif">
      <div className="notif-head"><h1>Notifications</h1>{unread > 0 && <Button variant="secondary" size="sm" onClick={readAll}>Mark all as read</Button>}</div>
      {error && <EmptyState title="Could not load notifications" text={error} />}
      {!list ? <div style={{ display: 'grid', gap: 8 }}><Skeleton height={56} /><Skeleton height={56} /></div>
        : !error && list.length === 0 ? <EmptyState title="You are all caught up" text="Updates about your requests and reviews will appear here." />
        : <ul className="notif-list">{list.map((n) => (
            <li key={n._id} className={n.read ? 'card' : 'card unread'}>
              <Link to={n.link || '/dashboard'} onClick={() => open(n)}><Bell size={16} /><span>{n.message}</span><time>{ago(n.createdAt)}</time></Link>
            </li>))}</ul>}
    </div>
  );
}
