import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare } from 'lucide-react';
import { fetchUnreadMessagesCount } from '../../api/conversations.js';

// Navbar link with unread messages badge. Polls every 30s and pauses when tab is hidden.
export default function MessagesLink() {
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let alive = true;
    const load = () => {
      if (document.hidden) return;
      fetchUnreadMessagesCount().then((n) => alive && setUnread(n)).catch(() => {});
    };
    load();
    const timer = setInterval(load, 30000);
    const onVis = () => { if (!document.hidden) load(); };
    window.addEventListener('messages:changed', load);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener('messages:changed', load);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  return (
    <Link to="/messages" className="bell" aria-label={unread ? `Messages, ${unread} unread` : 'Messages'}>
      <MessageSquare size={20} />
      {unread > 0 && <span className="bell-badge">{unread > 9 ? '9+' : unread}</span>}
    </Link>
  );
}
