import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, LayoutGrid, List as ListIcon } from 'lucide-react';
import { fetchItems } from '../api/items.js';
import { parseError } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import useDebounce from '../hooks/useDebounce.js';
import { CATEGORIES, CONDITIONS } from '../utils/constants.js';
import ItemGrid from '../components/items/ItemGrid.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Button from '../components/ui/Button.jsx';
import './Explore.css';

const SORTS = [['newest', 'Newest'], ['price_asc', 'Price: low to high'], ['price_desc', 'Price: high to low'], ['popular', 'Most popular']];

export default function Explore() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams(); // filters live in the URL so results are shareable
  const [search, setSearch] = useState(params.get('q') || '');
  const debounced = useDebounce(search);
  const [layout, setLayout] = useState('grid');
  const [showFilters, setShowFilters] = useState(false);
  const [state, setState] = useState({ items: [], meta: null, loading: true, error: '' });

  const get = (k) => params.get(k) || '';
  const setParam = (updates) => {
    const next = new URLSearchParams(params);
    Object.entries(updates).forEach(([k, v]) => (v === '' || v === false || v == null ? next.delete(k) : next.set(k, v)));
    if (!('page' in updates)) next.delete('page'); // any filter change goes back to page 1
    setParams(next, { replace: true });
  };

  useEffect(() => { if (debounced !== get('q')) setParam({ q: debounced }); }, [debounced]); // eslint-disable-line react-hooks/exhaustive-deps

  const query = params.toString();
  useEffect(() => {
    const ctrl = new AbortController();
    setState((s) => ({ ...s, loading: true, error: '' }));
    fetchItems({ ...Object.fromEntries(params), limit: 12 }, ctrl.signal)
      .then((r) => setState({ items: r.data.items, meta: r.meta, loading: false, error: '' }))
      .catch((err) => { if (err.code !== 'ERR_CANCELED') setState({ items: [], meta: null, loading: false, error: parseError(err).message }); });
    return () => ctrl.abort();
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps

  const clearAll = () => { setSearch(''); setParams({}, { replace: true }); };
  const hasFilters = [...params.keys()].some((k) => k !== 'page');
  const { items, meta, loading, error } = state;

  return (
    <div className="container section explore">
      <div className="explore-head">
        <h1>Explore items</h1>
        <div className="search-box">
          <Search size={18} />
          <input type="search" placeholder="Search calculators, textbooks, rackets…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search items" />
        </div>
      </div>

      <div className="explore-layout">
        <aside className={`filters card ${showFilters ? 'open' : ''}`} aria-label="Filters">
          <div className="filter-group">
            <h2>Category</h2>
            <div className="chips">
              <button className={!get('category') ? 'chip on' : 'chip'} onClick={() => setParam({ category: '' })}>All</button>
              {CATEGORIES.map((c) => <button key={c} className={get('category') === c ? 'chip on' : 'chip'} onClick={() => setParam({ category: c })}>{c}</button>)}
            </div>
          </div>
          <div className="filter-group">
            <h2>Price per day</h2>
            <label className="check"><input type="checkbox" checked={get('free') === 'true'} onChange={(e) => setParam({ free: e.target.checked ? 'true' : '', minPrice: '', maxPrice: '' })} /> Free items only</label>
            <div className="price-row">
              <input type="number" min="0" placeholder="Min ₹" aria-label="Minimum price" disabled={get('free') === 'true'} value={get('minPrice')} onChange={(e) => setParam({ minPrice: e.target.value })} />
              <span>to</span>
              <input type="number" min="0" placeholder="Max ₹" aria-label="Maximum price" disabled={get('free') === 'true'} value={get('maxPrice')} onChange={(e) => setParam({ maxPrice: e.target.value })} />
            </div>
          </div>
          <div className="filter-group">
            <h2>Condition</h2>
            <select value={get('condition')} onChange={(e) => setParam({ condition: e.target.value })} aria-label="Condition">
              <option value="">Any condition</option>
              {CONDITIONS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div className="filter-group">
            <h2>Availability</h2>
            <label className="check"><input type="checkbox" checked={get('available') === 'true'} onChange={(e) => setParam({ available: e.target.checked ? 'true' : '' })} /> Available now</label>
          </div>
          <div className="filter-group">
            <h2>Campus</h2>
            {user && (
              <label className="check"><input type="checkbox" checked={!!get('college')} onChange={(e) => setParam({ college: e.target.checked ? user.college : '' })} /> My college only</label>
            )}
            <input type="text" placeholder="Pickup location (e.g. Library)" aria-label="Location" value={get('location')} onChange={(e) => setParam({ location: e.target.value })} />
          </div>
          {hasFilters && <Button variant="secondary" size="sm" onClick={clearAll}>Clear all filters</Button>}
        </aside>

        <section>
          <div className="toolbar">
            <button className="btn btn-secondary btn-sm filter-toggle" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters}><SlidersHorizontal size={16} /> Filters</button>
            <p className="count" aria-live="polite">{loading ? 'Loading…' : `${meta?.total ?? 0} item${meta?.total === 1 ? '' : 's'}`}</p>
            <select value={get('sort') || 'newest'} onChange={(e) => setParam({ sort: e.target.value === 'newest' ? '' : e.target.value })} aria-label="Sort by">
              {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <div className="layout-toggle" role="group" aria-label="Layout">
              <button className={layout === 'grid' ? 'on' : ''} onClick={() => setLayout('grid')} aria-label="Grid view" aria-pressed={layout === 'grid'}><LayoutGrid size={16} /></button>
              <button className={layout === 'list' ? 'on' : ''} onClick={() => setLayout('list')} aria-label="List view" aria-pressed={layout === 'list'}><ListIcon size={16} /></button>
            </div>
          </div>

          {error ? (
            <EmptyState title="Could not load items" text={error} action={<Button onClick={() => setParams(new URLSearchParams(params))}>Try again</Button>} />
          ) : !loading && items.length === 0 ? (
            <EmptyState
              title={hasFilters ? 'No items match your filters' : 'No items listed yet'}
              text={hasFilters ? 'Try removing a filter or searching for something else.' : 'Be the first on campus to list something.'}
              action={hasFilters ? <Button variant="secondary" onClick={clearAll}>Clear filters</Button> : <Button to="/items/new">List an item</Button>}
            />
          ) : (
            <ItemGrid items={items} loading={loading} layout={layout} />
          )}

          {meta && meta.pages > 1 && (
            <nav className="pager" aria-label="Pagination">
              <Button variant="secondary" size="sm" disabled={meta.page <= 1} onClick={() => setParam({ page: meta.page - 1 })}>Previous</Button>
              <span>Page {meta.page} of {meta.pages}</span>
              <Button variant="secondary" size="sm" disabled={meta.page >= meta.pages} onClick={() => setParam({ page: meta.page + 1 })}>Next</Button>
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}
