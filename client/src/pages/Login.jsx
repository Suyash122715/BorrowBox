import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { parseError } from '../api/client.js';
import Field from '../components/ui/Field.jsx';
import Button from '../components/ui/Button.jsx';
import './Auth.css';

export default function Login() {
  const { user, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const from = useLocation().state?.from || '/dashboard';
  const [values, setValues] = useState({ email: '', password: '', remember: false });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from} replace />;

  const onChange = (e) => setValues({ ...values, [e.target.name]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!values.email.trim()) found.email = 'Email is required';
    if (!values.password) found.password = 'Password is required';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await login(values.email.trim(), values.password, values.remember);
      toast.success('Welcome back!');
      navigate(from, { replace: true });
    } catch (err) {
      const { message, fields } = parseError(err);
      setErrors(fields);
      toast.error(message);
    } finally { setBusy(false); }
  };

  return (
    <div className="auth-wrap">
      <form className="auth-card card" onSubmit={onSubmit} noValidate>
        <h1>Welcome back</h1>
        <p className="auth-sub">Log in to borrow and lend on your campus.</p>
        <Field label="College email" id="email" type="email" autoComplete="email" value={values.email} onChange={onChange} error={errors.email} />
        <Field label="Password" id="password" type="password" autoComplete="current-password" value={values.password} onChange={onChange} error={errors.password} />
        <label className="check"><input type="checkbox" name="remember" checked={values.remember} onChange={onChange} /> Keep me signed in for 30 days</label>
        <Button type="submit" disabled={busy} size="lg" className="full">{busy ? 'Logging in…' : 'Log in'}</Button>
        <p className="auth-alt">New to BorrowBox? <Link to="/register">Create an account</Link></p>
      </form>
    </div>
  );
}
