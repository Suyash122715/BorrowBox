export const CONDITIONS = ['New', 'Like new', 'Good', 'Fair'];
export const CATEGORIES = ['Books', 'Electronics', 'Academic Tools', 'Sports', 'Accessories', 'Other'];

// Stage 1 only: demo content for the landing page. Stage 3 replaces this with live API data.
// Photos come from loremflickr (keyword-based, free). ItemImage falls back cleanly if one fails.
const img = (kw, lock) => `https://loremflickr.com/640/480/${kw}?lock=${lock}`;
export const DEMO_ITEMS = [
  { _id: 'demo-1', title: 'Casio fx-991EX Scientific Calculator', category: 'Academic Tools', condition: 'Like new', pricePerDay: 0, images: [img('calculator', 11)], owner: { name: 'Meera Nair' }, location: 'Main Library', available: true },
  { _id: 'demo-2', title: 'Engineering Mathematics Textbook', category: 'Books', condition: 'Good', pricePerDay: 5, images: [img('textbook,books', 12)], owner: { name: 'Aarav Shah' }, location: 'Block B Hostel', available: true },
  { _id: 'demo-3', title: 'Yonex Badminton Racket', category: 'Sports', condition: 'Good', pricePerDay: 20, images: [img('badminton,racket', 13)], owner: { name: 'Rohan Iyer' }, location: 'Sports Complex', available: false },
  { _id: 'demo-4', title: 'Digital Multimeter', category: 'Electronics', condition: 'Fair', pricePerDay: 15, images: [img('multimeter,electronics', 14)], owner: { name: 'Priya Menon' }, location: 'ECE Block', available: true },
];

export const HOW_IT_WORKS = [
  { icon: 'Search', title: 'Discover items', text: 'Search your campus for books, gear and gadgets that peers are happy to lend.' },
  { icon: 'CalendarCheck', title: 'Request to borrow', text: 'Pick your dates and send a request. Overlapping bookings are blocked automatically.' },
  { icon: 'Handshake', title: 'Connect with peers', text: 'The owner approves, you meet on campus, and the handover is recorded.' },
  { icon: 'Star', title: 'Return and review', text: 'Return the item, confirm completion and leave a review to build trust.' },
];

export const CATEGORY_ICONS = { Books: 'BookOpen', Electronics: 'Cpu', 'Academic Tools': 'Ruler', Sports: 'Dumbbell', Accessories: 'Backpack', Other: 'Shapes' };

export const TESTIMONIALS = [
  { name: 'Demo Student A', role: 'CSE, 2nd year', quote: 'Borrowing a calculator for exam week saved me from buying one I would use twice.' },
  { name: 'Demo Student B', role: 'ECE, 3rd year', quote: 'I listed my idle multimeter and a junior picked it up the same day.' },
  { name: 'Demo Student C', role: 'ME, 1st year', quote: 'Everything is on campus, so pickups are easy and nobody has to travel.' },
];
