import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { X } from 'lucide-react';
import { createItem, fetchItem, updateItem } from '../api/items.js';
import { parseError } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { CATEGORIES, CONDITIONS } from '../utils/constants.js';
import { assetUrl } from '../utils/assets.js';
import { validateImage } from '../utils/validators.js';
import Field from '../components/ui/Field.jsx';
import Button from '../components/ui/Button.jsx';
import './Auth.css';
import './ItemForm.css';

const iso = (d) => new Date(d).toISOString().slice(0, 10);
const plusDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const BLANK = { title: '', description: '', category: '', condition: '', lendingType: 'free', pricePerDay: '', location: '', availableFrom: plusDays(0), availableTo: plusDays(30), instructions: '', isAvailable: true };
const MAX_IMAGES = 5;

function validate(v, imageCount) {
  const e = {};
  if (v.title.trim().length < 3) e.title = 'Title must be at least 3 characters';
  if (v.description.trim().length < 10) e.description = 'Describe the item in at least 10 characters';
  if (!v.category) e.category = 'Choose a category';
  if (!v.condition) e.condition = 'Choose a condition';
  if (v.lendingType === 'paid' && !(Number(v.pricePerDay) > 0)) e.pricePerDay = 'Enter a price per day above 0';
  if (v.location.trim().length < 2) e.location = 'Enter a campus pickup location';
  if (!v.availableFrom) e.availableFrom = 'Choose a start date';
  if (!v.availableTo) e.availableTo = 'Choose an end date';
  else if (v.availableFrom && v.availableTo < v.availableFrom) e.availableTo = 'End date must be on or after the start date';
  if (imageCount < 1) e.images = 'Add at least one photo';
  return e;
}

export default function ItemForm() {
  const { id } = useParams(); // present when editing
  const editing = !!id;
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [values, setValues] = useState(BLANK);
  const [existing, setExisting] = useState([]); // already-uploaded images that are kept
  const [files, setFiles] = useState([]); // newly chosen images
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(editing);

  useEffect(() => {
    if (!editing) return;
    fetchItem(id).then((it) => {
      if (String(it.owner._id) !== String(user._id)) { toast.error('You can only edit your own listings'); navigate('/dashboard', { replace: true }); return; }
      setValues({ title: it.title, description: it.description, category: it.category, condition: it.condition, lendingType: it.pricePerDay ? 'paid' : 'free', pricePerDay: it.pricePerDay || '', location: it.location, availableFrom: iso(it.availableFrom), availableTo: iso(it.availableTo), instructions: it.instructions || '', isAvailable: it.isAvailable });
      setExisting(it.images);
    }).catch((e) => { toast.error(parseError(e).message); navigate('/dashboard', { replace: true }); }).finally(() => setLoading(false));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Object URLs for previews of newly chosen files; revoked when the list changes.
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach(URL.revokeObjectURL), [previews]);

  const onChange = (e) => setValues({ ...values, [e.target.name]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const onFiles = (e) => {
    const chosen = [...e.target.files];
    e.target.value = '';
    let problem = '';
    const ok = [];
    for (const f of chosen) {
      const p = validateImage(f);
      if (p) problem = `${f.name}: ${p}`;
      else if (existing.length + files.length + ok.length >= MAX_IMAGES) problem = `A listing can have at most ${MAX_IMAGES} photos`;
      else ok.push(f);
    }
    setFiles([...files, ...ok]);
    setErrors({ ...errors, images: problem });
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const found = validate(values, existing.length + files.length);
    setErrors(found);
    if (Object.keys(found).length) return;
    const body = new FormData();
    Object.entries(values).forEach(([k, v]) => body.append(k, v));
    if (values.lendingType === 'free') body.set('pricePerDay', '0');
    // On edit, tell the server exactly which old images to keep (empty string = keep none).
    if (editing) (existing.length ? existing : ['']).forEach((img) => body.append('keepImages', img));
    files.forEach((f) => body.append('images', f));
    setBusy(true);
    try {
      const saved = editing ? await updateItem(id, body) : await createItem(body);
      toast.success(editing ? 'Listing updated' : 'Listing published');
      navigate(`/items/${saved._id}`);
    } catch (err) {
      const { message, fields } = parseError(err);
      setErrors(fields);
      toast.error(message);
    } finally { setBusy(false); }
  };

  if (loading) return <div className="container section">Loading…</div>;
  const total = existing.length + files.length;

  return (
    <div className="auth-wrap">
      <form className="auth-card card wide" onSubmit={onSubmit} noValidate>
        <h1>{editing ? 'Edit listing' : 'List an item'}</h1>
        <p className="auth-sub">Clear photos and honest condition notes help your item get borrowed.</p>

        <Field label="Item name" id="title" value={values.title} onChange={onChange} error={errors.title} maxLength={100} />
        <Field label="Description" id="description" error={errors.description}>
          <textarea id="description" name="description" rows={4} value={values.description} onChange={onChange} maxLength={1000} aria-invalid={!!errors.description} />
        </Field>

        <div className="grid-2">
          <Field label="Category" id="category" error={errors.category}>
            <select id="category" name="category" value={values.category} onChange={onChange}><option value="">Select category</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
          </Field>
          <Field label="Condition" id="condition" error={errors.condition}>
            <select id="condition" name="condition" value={values.condition} onChange={onChange}><option value="">Select condition</option>{CONDITIONS.map((c) => <option key={c}>{c}</option>)}</select>
          </Field>
          <Field label="Lending type" id="lendingType">
            <select id="lendingType" name="lendingType" value={values.lendingType} onChange={onChange}><option value="free">Free</option><option value="paid">Paid</option></select>
          </Field>
          {values.lendingType === 'paid' && <Field label="Price per day (₹)" id="pricePerDay" type="number" min="1" value={values.pricePerDay} onChange={onChange} error={errors.pricePerDay} />}
          <Field label="Pickup location on campus" id="location" value={values.location} onChange={onChange} error={errors.location} />
          <span />
          <Field label="Available from" id="availableFrom" type="date" value={values.availableFrom} onChange={onChange} error={errors.availableFrom} />
          <Field label="Available until" id="availableTo" type="date" min={values.availableFrom} value={values.availableTo} onChange={onChange} error={errors.availableTo} />
        </div>

        <Field label="Borrowing instructions (optional)" id="instructions" error={errors.instructions}>
          <textarea id="instructions" name="instructions" rows={2} value={values.instructions} onChange={onChange} maxLength={500} placeholder="When and where to meet, care instructions…" />
        </Field>

        <div className="field">
          <label>Photos ({total}/{MAX_IMAGES})</label>
          <div className="previews">
            {existing.map((img) => (
              <div className="preview" key={img}><img src={assetUrl(img)} alt="Current listing" /><button type="button" onClick={() => setExisting(existing.filter((x) => x !== img))} aria-label="Remove photo"><X size={14} /></button></div>
            ))}
            {files.map((f, i) => (
              <div className="preview" key={previews[i]}><img src={previews[i]} alt={f.name} /><button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`}><X size={14} /></button></div>
            ))}
            {total < MAX_IMAGES && (
              <label className="preview add" htmlFor="images">+ Add<input id="images" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={onFiles} /></label>
            )}
          </div>
          {errors.images && <span className="field-error" role="alert">{errors.images}</span>}
        </div>

        {editing && <label className="check"><input type="checkbox" name="isAvailable" checked={values.isAvailable} onChange={onChange} /> Listing is open for borrowing (untick to pause it)</label>}

        <div className="form-actions">
          <Button type="submit" disabled={busy} size="lg">{busy ? 'Saving…' : editing ? 'Save changes' : 'Publish listing'}</Button>
          <Button variant="ghost" size="lg" type="button" onClick={() => navigate(-1)}>Cancel</Button>
        </div>
      </form>
    </div>
  );
}
