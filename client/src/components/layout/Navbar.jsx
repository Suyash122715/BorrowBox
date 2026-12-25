import { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import Logo from '../ui/Logo.jsx';
import Button from '../ui/Button.jsx';
import Avatar from '../ui/Avatar.jsx';
import NotificationBell from './NotificationBell.jsx';
import MessagesLink from './MessagesLink.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { assetUrl } from '../../utils/assets.js';
import './Navbar.css';

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { user, isAdmin, logout } = useAuth();
  const close = () => setOpen(false);
  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Logo />
        <nav className={`nav-links ${open ? 'open' : ''}`} aria-label="Main">
          <NavLink to="/explore" onClick={close}>Explore</NavLink>
          <NavLink to="/wanted" onClick={close}>Wanted</NavLink>
          <Link to="/#how-it-works" onClick={close}>How It Works</Link>
          {user ? (
            <div className="nav-actions">
              <NavLink to="/dashboard" onClick={close}>Dashboard</NavLink>
              <NavLink to="/saved" onClick={close}>Saved</NavLink>
              <NavLink to="/items/new" onClick={close}>List an item</NavLink>
              {isAdmin && <NavLink to="/admin" onClick={close}>Admin</NavLink>}
              <span onClick={close}><MessagesLink /></span>
              <span onClick={close}><NotificationBell /></span>
              <Link to="/profile" onClick={close} className="nav-user" aria-label="Your profile">
                <Avatar name={user.name} src={assetUrl(user.avatar)} size={30} />
              </Link>
              <Button variant="ghost" size="sm" onClick={() => { close(); logout(); }}>Log out</Button>
            </div>
          ) : (
            <div className="nav-actions">
              <Button to="/login" variant="ghost" size="sm" onClick={close}>Login</Button>
              <Button to="/register" size="sm" onClick={close}>Sign Up</Button>
            </div>
          )}
        </nav>
        <button className="nav-toggle" onClick={() => setOpen(!open)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}>
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
    </header>
  );
}
