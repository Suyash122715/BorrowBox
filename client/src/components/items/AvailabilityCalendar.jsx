import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, dayStr, todayStr } from '../../utils/dates.js';
import './AvailabilityCalendar.css';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

// Month calendar for picking a borrow range. Days are disabled when outside the owner's
// lending window, in the past, or already booked. Selecting a range that would cross a
// booked day is refused, so the borrower cannot build an invalid request by clicking.
export default function AvailabilityCalendar({ from, to, booked = [], value, onChange }) {
  const today = todayStr();
  const first = from > today ? from : today;
  const [month, setMonth] = useState(() => first.slice(0, 7)); // "YYYY-MM"
  const [notice, setNotice] = useState('');

  const bookedDays = useMemo(() => {
    const set = new Set();
    booked.forEach((r) => { for (let d = dayStr(r.startDate); d <= dayStr(r.endDate); d = addDays(d, 1)) set.add(d); });
    return set;
  }, [booked]);

  const [year, mon] = month.split('-').map(Number);
  const lead = new Date(Date.UTC(year, mon - 1, 1)).getUTCDay();
  const length = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];

  const disabled = (d) => d < first || d > to || bookedDays.has(d);
  const crossesBooked = (a, b) => { for (let d = a; d <= b; d = addDays(d, 1)) if (bookedDays.has(d)) return true; return false; };
  const shift = (n) => { const d = new Date(Date.UTC(year, mon - 1 + n, 1)); setMonth(d.toISOString().slice(0, 7)); };

  const pick = (d) => {
    setNotice('');
    const { start, end } = value;
    if (!start || end || d < start) return onChange({ start: d, end: '' }); // begin a new range
    if (crossesBooked(start, d)) { setNotice('That range includes booked days. Pick a shorter one.'); return onChange({ start: d, end: '' }); }
    onChange({ start, end: d });
  };

  const inRange = (d) => value.start && (value.end ? d >= value.start && d <= value.end : d === value.start);
  const label = new Date(Date.UTC(year, mon - 1, 1)).toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const canPrev = month > first.slice(0, 7);
  const canNext = month < to.slice(0, 7);

  return (
    <div className="cal" aria-label="Availability calendar">
      <div className="cal-head">
        <button type="button" onClick={() => shift(-1)} disabled={!canPrev} aria-label="Previous month"><ChevronLeft size={18} /></button>
        <strong>{label}</strong>
        <button type="button" onClick={() => shift(1)} disabled={!canNext} aria-label="Next month"><ChevronRight size={18} /></button>
      </div>
      <div className="cal-grid">
        {WEEKDAYS.map((w) => <span key={w} className="cal-wd">{w}</span>)}
        {cells.map((d, i) => d === null ? <span key={`e${i}`} /> : (
          <button
            type="button" key={d} disabled={disabled(d)} onClick={() => pick(d)}
            className={['cal-day', inRange(d) ? 'sel' : '', bookedDays.has(d) ? 'booked' : '', d === today ? 'today' : ''].join(' ')}
            aria-pressed={inRange(d)} aria-label={`${d}${bookedDays.has(d) ? ', booked' : ''}`}
          >{Number(d.slice(8))}</button>
        ))}
      </div>
      <div className="cal-legend"><span><i className="dot sel" /> Selected</span><span><i className="dot booked" /> Booked</span><span><i className="dot off" /> Unavailable</span></div>
      {notice && <p className="field-error" role="alert">{notice}</p>}
    </div>
  );
}
