import { PackageOpen } from 'lucide-react';

export default function EmptyState({ title, text, action }) {
  return (
    <div className="card" style={{ padding: '48px 24px', textAlign: 'center', display: 'grid', gap: 10, justifyItems: 'center' }}>
      <PackageOpen size={36} color="var(--accent)" />
      <h3>{title}</h3>
      {text && <p style={{ color: 'var(--text-muted)', maxWidth: 420 }}>{text}</p>}
      {action}
    </div>
  );
}
