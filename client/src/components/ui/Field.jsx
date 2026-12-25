// Labelled input with inline error text, wired for accessibility.
export default function Field({ label, id, error, hint, children, ...inputProps }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children || <input id={id} name={id} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} {...inputProps} />}
      {hint && !error && <small>{hint}</small>}
      {error && <span className="field-error" id={`${id}-err`} role="alert">{error}</span>}
    </div>
  );
}
