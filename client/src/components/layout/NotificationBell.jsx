import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { fetchUnreadCount } from '../../api/community.js';

// Link to the notifications page with an unread badge. Polls once a minute (no websockets in v1).
export default function NotificationBell() {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = () => fetchUnreadCount().then((n) => alive && setUnread(n)).catch(() => {});
    load();
    const timer = setInterval(load, 60000);
    window.addEventListener('notifications:changed', load);
    return () => { alive = false; clearInterval(timer); window.removeEventListener('notifications:changed', load); };
  }, []);
  return (
    <Link to="/notifications" className="bell" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}>
      <Bell size={20} />
      {unread > 0 && <span className="bell-badge">{unread > 9 ? '9+' : unread}</span>}
    </Link>
  );
}
