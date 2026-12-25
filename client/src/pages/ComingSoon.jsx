import Button from '../components/ui/Button.jsx';

// Honest placeholder for routes whose feature lands in a later roadmap stage.
export default function ComingSoon({ title, stage }) {
  return (
    <div className="container section" style={{ textAlign: 'center', maxWidth: 560 }}>
      <p className="eyebrow">Planned for Stage {stage}</p>
      <h1 style={{ fontSize: '2rem' }}>{title}</h1>
      <p style={{ color: 'var(--text-muted)', margin: '12px 0 24px' }}>This page is not built yet. It is scheduled in the development roadmap.</p>
      <Button to="/" variant="secondary">Back to home</Button>
    </div>
  );
}
