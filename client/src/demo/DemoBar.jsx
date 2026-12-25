import { useAuth } from '../context/AuthContext.jsx';
import { useNavigate } from 'react-router-dom';
import { setDemoRole } from './install.js';

// Floating switcher shown only in the demo build: lets you browse as a visitor, student or admin.
export default function DemoBar() {
  const { user, isAdmin, login, logout } = useAuth();
  const navigate = useNavigate();
  const as = async (who) => {
    if (who === 'visitor') { setDemoRole('none'); logout(); navigate('/'); return; }
    setDemoRole(who);
    await login(who === 'admin' ? 'admin@bmsit.in' : 'aarav@bmsit.in', 'demo', false);
    navigate(who === 'admin' ? '/admin' : '/dashboard');
  };
  const current = !user ? 'visitor' : isAdmin ? 'admin' : 'student';
  return (
    <div className="demo-bar" role="region" aria-label="Demo controls">
      <span>Interactive demo · sample data, nothing is saved</span>
      {['visitor', 'student', 'admin'].map((w) => <button key={w} className={current === w ? 'on' : ''} onClick={() => as(w)} aria-pressed={current === w}>{w[0].toUpperCase() + w.slice(1)}</button>)}
    </div>
  );
}
