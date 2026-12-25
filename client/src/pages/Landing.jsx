import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ICONS as Icons } from '../utils/icons.js';
import Button from '../components/ui/Button.jsx';
import ItemImage from '../components/items/ItemImage.jsx';
import ItemGrid from '../components/items/ItemGrid.jsx';
import { fetchItems, fetchStats } from '../api/items.js';
import { CATEGORIES, CATEGORY_ICONS, DEMO_ITEMS, HOW_IT_WORKS, TESTIMONIALS } from '../utils/constants.js';
import './Landing.css';

export default function Landing() {
  // Featured items and community numbers come from the API. Failures are handled quietly:
  // the marketing page must still render when the backend is asleep or offline.
  const [featured, setFeatured] = useState({ items: [], loading: true, failed: false });
  const [stats, setStats] = useState(null);
  useEffect(() => {
    fetchItems({ sort: 'popular', available: 'true', limit: 4 })
      .then((r) => setFeatured({ items: r.data.items, loading: false, failed: false }))
      .catch(() => setFeatured({ items: [], loading: false, failed: true }));
    fetchStats().then(setStats).catch(() => setStats(null));
  }, []);

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <p className="eyebrow">Campus-exclusive sharing</p>
            <h1>Borrow what you need. Share what you have.</h1>
            <p className="hero-sub">BorrowBox connects students on your campus to lend and borrow textbooks, calculators, lab gear and sports equipment, so nobody buys something they only need for a week.</p>
            <div className="hero-cta">
              <Button to="/explore" size="lg">Explore Items</Button>
              <Button to="/register" variant="secondary" size="lg">Start Lending</Button>
            </div>
          </div>
          <div className="collage" aria-hidden="false">
            {DEMO_ITEMS.map((it, i) => (
              <div key={it._id} className={`collage-tile t${i + 1}`}>
                <ItemImage src={it.images[0]} alt={it.title} ratio="auto" category={it.category} />
                <span>{it.title.split(' ').slice(0, 2).join(' ')}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section" id="how-it-works">
        <div className="container">
          <div className="section-head"><p className="eyebrow">How it works</p><h2>Four simple steps</h2></div>
          <div className="steps">
            {HOW_IT_WORKS.map((s, i) => {
              const Icon = Icons[s.icon];
              return (
                <div className="step card" key={s.title}>
                  <span className="step-icon"><Icon size={20} /></span>
                  <span className="step-num" aria-hidden="true" data-n={`0${i + 1}`} />
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="section-head"><p className="eyebrow">Categories</p><h2>Find what you need</h2></div>
          <div className="cats">
            {CATEGORIES.map((c) => {
              const Icon = Icons[CATEGORY_ICONS[c]];
              return (
                <Link key={c} to={`/explore?category=${encodeURIComponent(c)}`} className="cat card">
                  <Icon size={22} /> {c}
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="section-head"><p className="eyebrow">Featured</p><h2>Available on campus</h2></div>
          {featured.failed ? (
            <p className="muted-note">Listings could not be loaded right now. <Link to="/explore">Try the Explore page</Link>.</p>
          ) : !featured.loading && featured.items.length === 0 ? (
            <p className="muted-note">Nothing is listed yet. <Link to="/items/new">Be the first to lend something.</Link></p>
          ) : (
            <ItemGrid items={featured.items} loading={featured.loading} count={4} />
          )}
        </div>
      </section>

      {stats && (
        <section className="container">
          <div className="stats card">
            <div><strong>{stats.members}</strong><span>Students joined</span></div>
            <div><strong>{stats.listings}</strong><span>Items listed</span></div>
            <div><strong>{stats.availableNow}</strong><span>Available right now</span></div>
          </div>
        </section>
      )}

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="section-head"><p className="eyebrow">Testimonials</p><h2>What students say</h2><p>Demo content for illustration only.</p></div>
          <div className="quotes">
            {TESTIMONIALS.map((t) => (
              <figure className="card quote" key={t.name}>
                <blockquote>“{t.quote}”</blockquote>
                <figcaption><strong>{t.name}</strong><span>{t.role}</span></figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className="container">
        <div className="cta-band">
          <h2>Got something sitting idle?</h2>
          <p>List it in a minute and help a classmate out.</p>
          <Button to="/register">Create your account</Button>
        </div>
      </section>
    </>
  );
}
