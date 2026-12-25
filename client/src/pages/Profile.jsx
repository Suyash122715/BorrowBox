import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { parseError } from '../api/client.js';
import { assetUrl } from '../utils/assets.js';
import { validateProfile, validateImage } from '../utils/validators.js';
import { isValidPhoneInput } from '../utils/contact.js';
import Field from '../components/ui/Field.jsx';
import Button from '../components/ui/Button.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Stars from '../components/ui/Stars.jsx';
import { fetchUserProfile, fetchBlockedUsers, unblockUser } from '../api/community.js';
import { ReviewList, StatsRow } from './UserProfile.jsx';
import './Auth.css';
import './Profile.css';

export default function Profile() {
  const { user, updateProfile } = useAuth();
  const toast = useToast();
  const [values, setValues] = useState({
    name: user.name,
    college: user.college,
    department: user.department,
    year: String(user.year),
    phone: user.phone || '',
    phoneShare: user.phoneShare || 'never',
  });
  const [blocked, setBlocked] = useState([]);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [activity, setActivity] = useState(null);
  useEffect(() => {
    fetchUserProfile(user._id).then(setActivity).catch(() => setActivity({ stats: null, reviews: [] }));
    fetchBlockedUsers().then(setBlocked).catch(() => setBlocked([]));
  }, [user._id]);

  useEffect(() => {
    if (!file) { setPreview(''); return undefined; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const onChange = (e) => setValues({ ...values, [e.target.name]: e.target.value });
  const onFile = (e) => {
    const f = e.target.files[0];
    const problem = validateImage(f);
    setErrors({ ...errors, avatar: problem });
    setFile(problem ? null : f || null);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const found = validateProfile(values);
    if (!isValidPhoneInput(values.phone)) found.phone = 'Enter a valid phone number (7–15 digits, optional leading +)';
    setErrors(found);
    if (Object.keys(found).length) return;
    const body = new FormData();
    Object.entries(values).forEach(([k, v]) => body.append(k, v));
    if (file) body.append('avatar', file);
    setBusy(true);
    try {
      await updateProfile(body);
      setFile(null);
      toast.success('Profile updated');
    } catch (err) {
      const { message, fields } = parseError(err);
      setErrors(fields);
      toast.error(message);
    } finally { setBusy(false); }
  };

  const since = new Date(user.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  return (
    <div className="container section profile-grid">
      <aside className="card profile-card">
        <Avatar name={user.name} src={preview || assetUrl(user.avatar)} size={96} />
        <h1>{user.name}</h1>
        <p className="muted">{user.department}, Year {user.year}</p>
        <p className="muted">{user.college}</p>
        <p className="muted small">Member since {since}</p>
        <p className="muted small">
          {user.ratingCount ? <><Stars value={user.ratingAvg} size={14} /> {user.ratingAvg.toFixed(1)} ({user.ratingCount})</> : 'No reviews yet'}
        </p>
      </aside>

      <form className="card profile-form" onSubmit={onSubmit} noValidate>
        <h2>Edit profile</h2>
        <div className="avatar-pick">
          <label htmlFor="avatar" className="btn btn-secondary btn-sm">Change photo</label>
          <input id="avatar" type="file" accept="image/jpeg,image/png,image/webp" onChange={onFile} hidden />
          {errors.avatar && <span className="field-error" role="alert">{errors.avatar}</span>}
        </div>
        <div className="grid-2">
          <Field label="Full name" id="name" value={values.name} onChange={onChange} error={errors.name} />
          <Field label="College email" id="email" value={user.email} disabled hint="Email cannot be changed" readOnly />
          <Field label="College name" id="college" value={values.college} onChange={onChange} error={errors.college} />
          <Field label="Department" id="department" value={values.department} onChange={onChange} error={errors.department} />
          <Field label="Year of study" id="year" error={errors.year}>
            <select id="year" name="year" value={values.year} onChange={onChange}>
              {[1, 2, 3, 4, 5, 6].map((y) => <option key={y} value={y}>Year {y}</option>)}
            </select>
          </Field>
          <Field
            label="Phone / WhatsApp number (optional)"
            id="phone"
            name="phone"
            value={values.phone}
            onChange={onChange}
            error={errors.phone}
            placeholder="+919876543210"
          />
          <Field label="Share my number" id="phoneShare" error={errors.phoneShare}>
            <select id="phoneShare" name="phoneShare" value={values.phoneShare} onChange={onChange}>
              <option value="never">Never (keep private)</option>
              <option value="after_approval">Only after a request is approved</option>
            </select>
          </Field>
        </div>
        <p className="muted small" style={{ marginTop: 8 }}>
          <strong>Privacy note:</strong> Your phone number is never shown on public profiles, listings, or search results. If you choose &ldquo;Only after a request is approved&rdquo;, it is only visible to the other person while a borrow request is <em>approved</em>, <em>active</em>, or <em>return requested</em>, and disappears as soon as the request closes.
        </p>
        <div><Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</Button></div>
      </form>

      <div className="profile-activity">
        {activity?.stats && <StatsRow stats={activity.stats} />}
        <section><h2 style={{ margin: '8px 0 12px' }}>Reviews about you</h2>{activity ? <ReviewList reviews={activity.reviews} /> : <p className="muted">Loading…</p>}</section>
        {blocked.length > 0 && (
          <section style={{ marginTop: 16 }}>
            <h2 style={{ margin: '8px 0 12px' }}>Blocked users</h2>
            <ul className="reviews">
              {blocked.map((b) => (
                <li key={b._id} className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <span><strong>{b.name}</strong> <span className="muted small">{b.department}</span></span>
                  <Button size="sm" variant="secondary" onClick={async () => {
                    try { await unblockUser(b._id); setBlocked((prev) => prev.filter((x) => x._id !== b._id)); toast.success(`Unblocked ${b.name}`); }
                    catch (err) { toast.error(parseError(err).message); }
                  }}>Unblock</Button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
