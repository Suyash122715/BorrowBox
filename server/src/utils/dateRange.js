// Dates are whole days stored as UTC midnight. Ranges are inclusive on both ends,
// so a booking ending on the 10th conflicts with one starting on the 10th.

// Turns "2026-12-15" (or an ISO string) into a Date at UTC midnight.
export const toDay = (value) => new Date(`${String(value).slice(0, 10)}T00:00:00.000Z`);

export const today = () => { const d = new Date(); d.setUTCHours(0, 0, 0, 0); return d; };

// Two inclusive ranges overlap iff each one starts on or before the other ends.
export const overlaps = (aStart, aEnd, bStart, bEnd) => aStart <= bEnd && bStart <= aEnd;

// Number of calendar days in an inclusive range (15th to 15th is 1 day).
export const daysBetween = (start, end) => Math.round((end - start) / 864e5) + 1;
