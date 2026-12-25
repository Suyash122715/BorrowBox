// Day strings ("YYYY-MM-DD") are compared as text; that ordering matches calendar order.
// They are UTC days, the same convention the server uses.
export const dayStr = (d) => new Date(d).toISOString().slice(0, 10);
export const todayStr = () => dayStr(new Date());
export const addDays = (s, n) => { const d = new Date(`${s}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return dayStr(d); };
export const daysBetween = (a, b) => Math.round((new Date(`${b}T00:00:00Z`) - new Date(`${a}T00:00:00Z`)) / 864e5) + 1;
export const fmtDay = (s) => new Date(`${String(s).slice(0, 10)}T00:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
