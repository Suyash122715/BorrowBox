import { Link } from 'react-router-dom';
import Logo from '../ui/Logo.jsx';
import './Footer.css';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div>
          <Logo light />
          <p>A campus-exclusive platform for borrowing and lending what students already own.</p>
        </div>
        <div>
          <h4>Platform</h4>
          <Link to="/explore">Explore items</Link>
          <Link to="/#how-it-works">How it works</Link>
          <Link to="/register">Start lending</Link>
        </div>
        <div>
          <h4>Account</h4>
          <Link to="/login">Login</Link>
          <Link to="/register">Sign up</Link>
        </div>
      </div>
      <div className="container footer-bottom">© {new Date().getFullYear()} BorrowBox. College Web Technology project.</div>
    </footer>
  );
}
