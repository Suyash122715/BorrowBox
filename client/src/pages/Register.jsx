import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { parseError } from '../api/client.js';
import { validateRegister, validateImage } from '../utils/validators.js';
import Field from '../components/ui/Field.jsx';
import Button from '../components/ui/Button.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import './Auth.css';

const EMPTY = { name: '', email: '', password: '', confirmPassword: '', college: '', department: '', year: '' };

export default function Register() {
  const { user, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [values, setValues] = useState(EMPTY);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  // Local image preview; the object URL is released when the file changes or the page unmounts.
  useEffect(() => {
    if (!file) { setPreview(''); return undefined; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  if (user) return <Navigate to="/dashboard" replace />;

  const onChange = (e) => setValues({ ...values, [e.target.name]: e.target.value });
  const onFile = (e) => {
    const f = e.target.files[0];
    const problem = validateImage(f);
    setErrors({ ...errors, avatar: problem });
    setFile(problem ? null : f || null);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const found = validateRegister(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    const body = new FormData();
    Object.entries(values).forEach(([k, v]) => body.append(k, k === 'email' || k === 'name' ? v.trim() : v));
    if (file) body.append('avatar', file);
    setBusy(true);
    try {
      await register(body);
      toast.success('Account created. Welcome to BorrowBox!');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const { message, fields } = parseError(err);
      setErrors(fields);
      toast.error(message);
    } finally { setBusy(false); }
  };

  return (
    <div className="auth-wrap">
      <form className="auth-card card wide" onSubmit={onSubmit} noValidate>
        <h1>Join your campus</h1>
        <p className="auth-sub">Create an account to start borrowing and lending.</p>

        <div className="avatar-pick">
          <Avatar name={values.name || 'You'} src={preview} size={64} />
          <div>
            <label htmlFor="avatar" className="btn btn-secondary btn-sm">Choose photo (optional)</label>
            <input id="avatar" name="avatar" type="file" accept="image/jpeg,image/png,image/webp" onChange={onFile} hidden />
            {errors.avatar && <span className="field-error" role="alert">{errors.avatar}</span>}
          </div>
        </div>

        <div className="grid-2">
          <Field label="Full name" id="name" autoComplete="name" value={values.name} onChange={onChange} error={errors.name} />
          <Field label="College email" id="email" type="email" autoComplete="email" value={values.email} onChange={onChange} error={errors.email} />
          <Field label="Password" id="password" type="password" autoComplete="new-password" hint="8+ characters with a letter and a number" value={values.password} onChange={onChange} error={errors.password} />
          <Field label="Confirm password" id="confirmPassword" type="password" autoComplete="new-password" value={values.confirmPassword} onChange={onChange} error={errors.confirmPassword} />
          <Field label="College name" id="college" value={values.college} onChange={onChange} error={errors.college} />
          <Field label="Department" id="department" value={values.department} onChange={onChange} error={errors.department} />
          <Field label="Year of study" id="year" error={errors.year}>
            <select id="year" name="year" value={values.year} onChange={onChange} aria-invalid={!!errors.year}>
              <option value="">Select year</option>
              {[1, 2, 3, 4, 5, 6].map((y) => <option key={y} value={y}>Year {y}</option>)}
            </select>
          </Field>
        </div>

        <Button type="submit" disabled={busy} size="lg" className="full">{busy ? 'Creating account…' : 'Create account'}</Button>
        <p className="auth-alt">Already a member? <Link to="/login">Log in</Link></p>
      </form>
    </div>
  );
}
