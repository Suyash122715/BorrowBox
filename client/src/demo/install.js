// In-browser fake backend for the single-file demo build (`npm run build:demo`).
// It replaces axios's network adapter, so every page runs unchanged against sample data held in memory.
// Nothing is saved: refresh the page and it resets. It is NOT the real server.
import axios, { AxiosError } from 'axios';
import api from '../api/client.js';
import './demo.css';

const DAY = 86400000;
const iso = (n) => new Date(Date.UTC(...(() => { const d = new Date(Date.now() + n * DAY); return [d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()]; })())).toISOString();
const COLLEGE = 'BMS Institute of Technology and Management';

const user = (_id, name, department, year, ratingAvg, ratingCount, phone = '', phoneShare = 'never') => ({
  _id, name, avatar: '', college: COLLEGE, department, year, ratingAvg, ratingCount, phone, phoneShare, collegeDomainVerified: true, createdAt: '2026-08-10T00:00:00Z',
});
const USERS = {
  me: user('me', 'Aarav Shah', 'CSE', 2, 4.7, 3, '+919876500001', 'after_approval'),
  o1: user('o1', 'Meera Nair', 'ECE', 3, 4.8, 5, '+919876500002', 'after_approval'),
  o2: user('o2', 'Rohan Iyer', 'ME', 2, 4.5, 2, '+919876500003', 'never'),
  o3: user('o3', 'Priya Menon', 'ECE', 4, 5, 3, '+919876500004', 'after_approval'),
};

const CATALOG = [
  ['i1', 'Casio fx-991EX Scientific Calculator', 'Academic Tools', 'Like new', 0, 'Main Library', 'o1', 'Allowed in most exams. Fresh batteries and a protective cover included.'],
  ['i2', 'Engineering Mathematics Textbook', 'Books', 'Good', 5, 'Block B Hostel', 'me', 'Clean copy with a few pencil notes. Covers the full first-year syllabus.'],
  ['i3', 'Digital Multimeter (DT830B)', 'Electronics', 'Good', 15, 'ECE Block', 'o1', 'Works for voltage, current and resistance. Probes in good condition.'],
  ['i4', 'Yonex Badminton Racket', 'Sports', 'Good', 20, 'Sports Complex', 'o2', 'Lightweight racket with a fresh grip. Shuttles not included.'],
  ['i5', 'Arduino Uno Starter Kit', 'Electronics', 'Like new', 30, 'CSE Block', 'o3', 'Board, breadboard, jumper wires, LEDs and sensors for first projects.'],
  ['i6', 'Trekking Backpack (40L)', 'Accessories', 'Good', 35, 'Hostel Gate', 'o3', 'Padded straps and a rain cover. Great for weekend treks.'],
  ['i7', 'Drafting Board and Mini Drafter', 'Academic Tools', 'Fair', 10, 'Block A Hostel', 'me', 'Used for one semester. Ideal for engineering graphics.'],
  ['i8', 'Football (Size 5)', 'Sports', 'Good', 0, 'Sports Complex', 'o2', 'Properly inflated match ball. Free for club practice.'],
];

let seq = 100;
const nid = (p) => `${p}${++seq}`;
let role = 'student';
let state;

function reset() {
  state = {
    items: CATALOG.map(([_id, title, category, condition, pricePerDay, location, o, description], n) => ({
      _id, title, description, category, condition, pricePerDay, images: [], location, owner: o,
      availableFrom: iso(-3), availableTo: iso(80), instructions: 'Meet at the pickup point. Please return it clean and on time.',
      isAvailable: true, status: 'active', views: 10 + n * 3, createdAt: iso(-20 + n),
    })),
    requests: [],
    saved: new Set(['i3']),
    notes: [
      { _id: 'n1', type: 'request_received', message: 'Rohan Iyer wants to borrow "Engineering Mathematics Textbook"', link: '/dashboard', read: false, createdAt: iso(0) },
      { _id: 'n2', type: 'request_approved', message: 'Priya Menon approved your request for "Arduino Uno Starter Kit"', link: '/dashboard', read: false, createdAt: iso(0) },
      { _id: 'n3', type: 'review_received', message: 'Meera Nair left you a 5-star review', link: '/users/me', read: true, createdAt: iso(-3) },
    ],
    reviews: [
      { _id: 'v1', rating: 5, comment: 'Super smooth handover and the calculator worked perfectly for my exam.', reviewer: { name: 'Rohan Iyer' }, item: { title: 'Casio fx-991EX Scientific Calculator' }, createdAt: iso(-9) },
      { _id: 'v2', rating: 4, comment: 'Friendly and on time.', reviewer: { name: 'Priya Menon' }, item: { title: 'Digital Multimeter (DT830B)' }, createdAt: iso(-21) },
    ],
    suspended: new Set(),
    blocked: new Set(),
    conversations: [],
    messages: [],
    wanted: [
      { _id: 'w1', title: 'Lab Coat (Size M)', category: 'Accessories', notes: 'Need it for Chemistry lab this week.', neededBy: iso(5), campusArea: 'Main Block', status: 'open', requester: 'o1', createdAt: iso(-1) },
      { _id: 'w2', title: 'Casio Scientific Calculator', category: 'Academic Tools', notes: 'For Friday morning exam.', neededBy: iso(4), campusArea: 'Main Library', status: 'open', requester: 'o2', createdAt: iso(-2) },
    ],
    reports: [{ _id: 'p1', targetType: 'item', reason: 'misleading', details: 'Photos do not match the description.', status: 'open', createdAt: iso(-2), reporter: 'Rita Das', item: 'i6' }],
  };
  const mk = (item, borrower, status, s, e, extra = {}) => state.requests.push({
    _id: nid('q'), item, borrower, startDate: iso(s), endDate: iso(e), message: 'Hi! Could I pick this up after my 4 PM lab?',
    status, reviewed: false, createdAt: iso(s - 2), history: [], meetup: { place: '', time: null, proposedBy: null, acceptedBy: null, status: 'none' }, ...extra,
  });
  mk('i2', 'o2', 'pending', 3, 5);
  mk('i7', 'o3', 'approved', 3, 5, { meetup: { place: 'Block A Hostel', time: iso(3), proposedBy: 'o3', acceptedBy: null, status: 'proposed' } });
  mk('i2', 'o1', 'active', -2, 1);
  mk('i7', 'o2', 'completed', -14, -12, { reviewed: true });
  mk('i3', 'me', 'pending', 4, 6);
  mk('i5', 'me', 'active', -1, 2);
  mk('i1', 'me', 'completed', -20, -18);
  mk('i8', 'me', 'rejected', 6, 7);
  mk('i4', 'o3', 'active', -1, 2);

  // Sample conversation linked to active request for Arduino kit
  const arduinoReq = state.requests.find((r) => r.item === 'i5' && r.borrower === 'me');
  const convId = 'c1';
  state.conversations.push({
    _id: convId,
    participants: ['me', 'o3'],
    item: 'i5',
    request: arduinoReq?._id || null,
    lastMessageText: 'See you at CSE Block at 4 PM!',
    lastMessageSender: 'o3',
    lastMessageAt: new Date(Date.now() - 3600000).toISOString(),
  });
  state.messages.push(
    { _id: 'm1', conversation: convId, sender: null, kind: 'system', text: 'Request approved', createdAt: new Date(Date.now() - 7200000).toISOString(), readAt: new Date().toISOString() },
    { _id: 'm2', conversation: convId, sender: 'me', kind: 'user', text: 'Hi Priya! Can I pick up the Arduino kit after my 4 PM lab?', createdAt: new Date(Date.now() - 5400000).toISOString(), readAt: new Date().toISOString() },
    { _id: 'm3', conversation: convId, sender: 'o3', kind: 'user', text: 'See you at CSE Block at 4 PM!', createdAt: new Date(Date.now() - 3600000).toISOString(), readAt: null },
  );
}

// ---------- helpers that shape records exactly like the real API ----------
const BLOCKING = ['approved', 'active', 'return_requested'];
const CLOSED = ['completed', 'cancelled', 'rejected'];
const CONTACT_VISIBLE = ['approved', 'active', 'return_requested'];
const me = () => {
  if (role === 'none') return null;
  return { ...USERS.me, email: role === 'admin' ? 'admin@bmsit.in' : 'aarav@bmsit.in', role: role === 'admin' ? 'admin' : 'student' };
};
const pub = (id) => {
  const src = USERS[id] || USERS.o1;
  const { phone, phoneShare, ...rest } = src;
  return rest;
};
const otherContactFor = (id, status) => {
  const src = USERS[id];
  if (!src || !src.phone || src.phoneShare !== 'after_approval') return null;
  return CONTACT_VISIBLE.includes(status) ? { phone: src.phone } : null;
};
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / DAY) + 1;
const onLoan = (id) => state.requests.some((r) => r.item === id && ['active', 'return_requested'].includes(r.status));
const shapeItem = (i) => {
  const loan = onLoan(i._id);
  return {
    ...i, owner: pub(i.owner), onLoan: loan,
    available: i.isAvailable && i.status === 'active' && !loan && new Date(i.availableTo) > new Date(),
    requestCount: state.requests.filter((r) => r.item === i._id).length,
    bookedRanges: state.requests.filter((r) => r.item === i._id && BLOCKING.includes(r.status)).map((r) => ({ startDate: r.startDate, endDate: r.endDate })),
  };
};
const brief = (id) => { const i = state.items.find((x) => x._id === id); return { _id: i._id, title: i.title, images: i.images, category: i.category, pricePerDay: i.pricePerDay, location: i.location, status: i.status }; };
const shapeReq = (r, forRole) => {
  const item = state.items.find((x) => x._id === r.item);
  const days = daysBetween(r.startDate, r.endDate);
  const otherId = forRole === 'owner' ? r.borrower : item.owner;
  const overdueDays = ['active', 'return_requested'].includes(r.status) ? Math.max(0, Math.floor((Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()) - new Date(r.endDate).setUTCHours(0, 0, 0, 0)) / DAY)) : 0;
  const base = { ...r, item: brief(r.item), days, pricePerDay: item.pricePerDay, total: item.pricePerDay * days, otherContact: otherContactFor(otherId, r.status), isOverdue: overdueDays > 0, overdueDays };
  return forRole === 'owner' ? { ...base, borrower: pub(r.borrower) } : { ...base, owner: pub(item.owner) };
};
const mineOwner = (r) => state.items.find((x) => x._id === r.item).owner === 'me';

const ok = (data, meta, status = 200) => ({ status, body: { success: true, data, ...(meta ? { meta } : {}) } });
const fail = (status, message, errors) => ({ status, body: { success: false, message, ...(errors ? { errors } : {}) } });
const page = (list, q) => {
  const limit = Number(q.limit) || 12, p = Number(q.page) || 1;
  return { slice: list.slice((p - 1) * limit, p * limit), meta: { page: p, limit, total: list.length, pages: Math.max(1, Math.ceil(list.length / limit)) } };
};
const notify = (message, type = 'request_received') => state.notes.unshift({ _id: nid('n'), type, message, link: '/dashboard', read: false, createdAt: new Date().toISOString() });
const unread = () => state.notes.filter((n) => !n.read).length;

// State machine, same transitions as the real server's requestWorkflow.js.
const FLOW = {
  approve: { from: ['pending'], to: 'approved', by: 'owner' },
  reject: { from: ['pending'], to: 'rejected', by: 'owner' },
  cancel: { from: ['pending', 'approved'], to: 'cancelled', by: 'either' }, // owners may only cancel after approving; pending uses reject
  handover: { from: ['approved'], to: 'active', by: 'owner' },
  request_return: { from: ['active'], to: 'return_requested', by: 'borrower' },
  complete: { from: ['active', 'return_requested'], to: 'completed', by: 'owner' },
};

function body(config) {
  const d = config.data;
  if (!d) return {};
  if (typeof d === 'string') { try { return JSON.parse(d); } catch { return {}; } }
  if (typeof FormData !== 'undefined' && d instanceof FormData) {
    const o = {}; d.forEach((v, k) => { if (k === 'images') (o.images ||= []).push(v); else if (k === 'keepImages') (o.keepImages ||= []).push(v); else o[k] = v; }); return o;
  }
  return d;
}

function route(method, path, q, b) {
  const seg = path.split('/').filter(Boolean);
  const [a, id, third] = seg;
  const u = me();

  if (a === 'auth') {
    if (id === 'me') return u ? ok({ user: u }) : fail(401, 'Not signed in');
    if (id === 'login') return ok({ token: 'demo', user: me() || { ...USERS.me, email: b.email, role: 'student' } });
    if (id === 'register') { USERS.me.name = b.name || USERS.me.name; USERS.me.department = b.department || USERS.me.department; role = 'student'; return ok({ token: 'demo', user: me() }, null, 201); }
  }
  if (a === 'stats') {
    const done = state.requests.filter((r) => r.status === 'completed');
    const totalDaysLent = done.reduce((s, r) => s + daysBetween(r.startDate, r.endDate), 0);
    return ok({ members: 42, activeMembers: 42, listings: 57, availableNow: 49, loansCompleted: done.length + 29, totalDaysLent: totalDaysLent + 94 });
  }

  if (a === 'wanted') {
    if (!id && method === 'GET') {
      let rows = state.wanted.filter((w) => w.status === 'open');
      if (q.category) rows = rows.filter((w) => w.category === q.category);
      return ok({ posts: rows.map((w) => ({ ...w, requester: pub(w.requester) })) });
    }
    if (!u) return fail(401, 'Please log in');
    if (!id && method === 'POST') {
      const post = { _id: nid('w'), title: b.title, category: b.category, notes: b.notes || '', neededBy: b.neededBy, campusArea: b.campusArea, status: 'open', requester: 'me', createdAt: new Date().toISOString() };
      state.wanted.unshift(post);
      return ok({ post: { ...post, requester: pub('me') } }, null, 201);
    }
    if (id && method === 'DELETE') {
      const post = state.wanted.find((w) => w._id === id);
      if (post) post.status = 'closed';
      return ok({ post });
    }
    if (id && third === 'respond' && method === 'POST') {
      const post = state.wanted.find((w) => w._id === id);
      if (!post) return fail(404, 'Post not found');
      const conv = { _id: nid('c'), participants: ['me', post.requester], item: b.itemId || 'i2', request: null, lastMessageText: `I have "${post.title}"!`, lastMessageSender: 'me', lastMessageAt: new Date().toISOString() };
      state.conversations.unshift(conv);
      state.messages.push({ _id: nid('m'), conversation: conv._id, sender: null, kind: 'system', text: `Aarav Shah responded to wanted post "${post.title}".`, createdAt: new Date().toISOString(), readAt: null });
      return ok({ conversationId: conv._id });
    }
  }

  if (a === 'items') {
    if (id === 'mine') return ok({ items: state.items.filter((i) => i.owner === 'me' && i.status === 'active').map(shapeItem) });
    if (!id && method === 'GET') {
      let l = state.items.filter((i) => i.status === 'active').map(shapeItem);
      if (q.q) l = l.filter((i) => (i.title + i.description).toLowerCase().includes(q.q.toLowerCase()));
      if (q.category) l = l.filter((i) => i.category === q.category);
      if (q.condition) l = l.filter((i) => i.condition === q.condition);
      if (q.free === 'true') l = l.filter((i) => i.pricePerDay === 0);
      if (q.minPrice) l = l.filter((i) => i.pricePerDay >= +q.minPrice);
      if (q.maxPrice) l = l.filter((i) => i.pricePerDay <= +q.maxPrice);
      if (q.available === 'true') l = l.filter((i) => i.available);
      if (q.owner) l = l.filter((i) => i.owner._id === q.owner);
      if (q.location) l = l.filter((i) => i.location.toLowerCase().includes(q.location.toLowerCase()));
      if (q.sort === 'price_asc') l.sort((x, y) => x.pricePerDay - y.pricePerDay);
      else if (q.sort === 'price_desc') l.sort((x, y) => y.pricePerDay - x.pricePerDay);
      else if (q.sort === 'popular') l.sort((x, y) => y.views - x.views);
      else l.sort((x, y) => new Date(y.createdAt) - new Date(x.createdAt));
      const { slice, meta } = page(l, q);
      return ok({ items: slice }, meta);
    }
    if (!id && method === 'POST') {
      const imgs = (b.images || []).map((f) => (f instanceof Blob ? URL.createObjectURL(f) : '')).filter(Boolean);
      const item = { _id: nid('i'), title: b.title, description: b.description, category: b.category, condition: b.condition, pricePerDay: b.lendingType === 'free' ? 0 : Number(b.pricePerDay) || 0, images: imgs, location: b.location, owner: 'me', availableFrom: b.availableFrom || iso(0), availableTo: b.availableTo || iso(60), instructions: b.instructions || '', isAvailable: true, status: 'active', views: 0, createdAt: new Date().toISOString() };
      state.items.unshift(item);
      return ok({ item: shapeItem(item) }, null, 201);
    }
    const item = state.items.find((i) => i._id === id);
    if (!item) return fail(404, 'Item not found');
    if (method === 'GET') { item.views += 1; return ok({ item: shapeItem(item) }); }
    if (item.owner !== 'me' && role !== 'admin') return fail(403, 'You can only change your own listings');
    if (method === 'PUT') { Object.assign(item, { title: b.title, description: b.description, category: b.category, condition: b.condition, location: b.location, instructions: b.instructions, pricePerDay: b.lendingType === 'free' ? 0 : Number(b.pricePerDay) || 0 }); return ok({ item: shapeItem(item) }); }
    if (method === 'DELETE') { item.status = 'removed'; return ok({}); }
  }

  if (!u) return fail(401, 'Please log in');

  if (a === 'users') {
    if (id === 'me' && third === 'blocked') return ok({ users: [...state.blocked].map((uid) => pub(uid)) });
    if (id === 'me' && method === 'PUT') {
      Object.assign(USERS.me, {
        name: b.name || USERS.me.name,
        department: b.department || USERS.me.department,
        year: Number(b.year) || USERS.me.year,
        college: b.college || USERS.me.college,
        phone: b.phone !== undefined ? b.phone : USERS.me.phone,
        phoneShare: b.phoneShare || USERS.me.phoneShare,
      });
      return ok({ user: me() });
    }
    if (third === 'block') {
      if (method === 'POST') { state.blocked.add(id); return ok({ blocked: true, userId: id }); }
      if (method === 'DELETE') { state.blocked.delete(id); return ok({ blocked: false, userId: id }); }
    }
    const uid = id === 'me' ? 'me' : id;
    if (!USERS[uid]) return fail(404, 'User not found');
    return ok({ user: uid === 'me' ? me() : pub(uid), stats: { itemsListed: state.items.filter((i) => i.owner === uid && i.status === 'active').length, itemsBorrowed: 3, completedLending: 4 }, reviews: state.reviews, isBlocked: state.blocked.has(uid) });
  }

  if (a === 'conversations') {
    const shapeConv = (c) => {
      const otherId = c.participants.find((p) => p !== 'me') || c.participants[0];
      const req = c.request ? state.requests.find((r) => r._id === c.request) : null;
      const unreadCount = state.messages.filter((m) => m.conversation === c._id && m.kind === 'user' && m.sender !== 'me' && !m.readAt).length;
      return {
        ...c,
        item: brief(c.item),
        participants: c.participants.map(pub),
        otherUser: pub(otherId),
        otherContact: otherContactFor(otherId, req?.status),
        request: req ? { _id: req._id, status: req.status, startDate: req.startDate, endDate: req.endDate, meetup: req.meetup } : null,
        unreadCount,
        readOnly: Boolean(req && CLOSED.includes(req.status)),
      };
    };
    if (id === 'unread-count') {
      const count = state.messages.filter((m) => m.kind === 'user' && m.sender !== 'me' && !m.readAt).length;
      return ok({ count });
    }
    if (!id && method === 'GET') {
      const list = [...state.conversations].sort((x, y) => new Date(y.lastMessageAt) - new Date(x.lastMessageAt)).map(shapeConv);
      return ok({ conversations: list });
    }
    if (!id && method === 'POST') {
      const item = state.items.find((i) => i._id === b.itemId);
      if (!item) return fail(404, 'Item not found');
      const target = b.requestId ? (() => { const r = state.requests.find((x) => x._id === b.requestId); return r ? (r.borrower === 'me' ? item.owner : r.borrower) : item.owner; })() : item.owner;
      if (target === 'me') return fail(400, 'You cannot message yourself');
      if (state.blocked.has(target)) return fail(403, 'Messaging is blocked between you and this user');
      let conv = state.conversations.find((c) => c.item === item._id && c.participants.includes(target));
      if (!conv) {
        conv = { _id: nid('c'), participants: ['me', target], item: item._id, request: b.requestId || null, lastMessageText: '', lastMessageSender: null, lastMessageAt: new Date().toISOString() };
        state.conversations.unshift(conv);
      }
      return ok({ conversation: shapeConv(conv) });
    }
    const conv = state.conversations.find((c) => c._id === id);
    if (!conv) return fail(404, 'Conversation not found');
    if (third === 'messages' && method === 'GET') {
      let msgs = state.messages.filter((m) => m.conversation === conv._id);
      if (q.after) msgs = msgs.filter((m) => new Date(m.createdAt) > new Date(q.after));
      return ok({ conversation: shapeConv(conv), messages: msgs });
    }
    if (third === 'messages' && method === 'POST') {
      const req = conv.request ? state.requests.find((r) => r._id === conv.request) : null;
      if (req && CLOSED.includes(req.status)) return fail(409, 'This conversation is read-only because the request is closed');
      const msg = { _id: nid('m'), conversation: conv._id, sender: 'me', kind: 'user', text: String(b.text || '').trim(), createdAt: new Date().toISOString(), readAt: null };
      state.messages.push(msg);
      conv.lastMessageText = msg.text; conv.lastMessageSender = 'me'; conv.lastMessageAt = msg.createdAt;
      return ok({ message: msg }, null, 201);
    }
    if (third === 'read' && method === 'PATCH') {
      state.messages.forEach((m) => { if (m.conversation === conv._id && m.sender !== 'me') m.readAt = new Date().toISOString(); });
      return ok({ ok: true });
    }
    if (third === 'report' && method === 'POST') {
      const evidence = state.messages.filter((m) => m.conversation === conv._id).slice(-20).map((m) => ({ senderName: m.sender ? (USERS[m.sender]?.name || 'User') : 'System', text: m.text, kind: m.kind, createdAt: m.createdAt }));
      const rep = { _id: nid('p'), targetType: 'conversation', reason: b.reason, details: b.details || '', status: 'open', createdAt: new Date().toISOString(), reporter: 'Aarav Shah', item: conv.item, evidence };
      state.reports.unshift(rep);
      return ok({ report: rep }, null, 201);
    }
  }

  if (a === 'requests') {
    if (id === 'incoming') return ok({ requests: state.requests.filter(mineOwner).map((r) => shapeReq(r, 'owner')) });
    if (id === 'outgoing') return ok({ requests: state.requests.filter((r) => r.borrower === 'me').map((r) => shapeReq(r, 'borrower')) });
    if (!id && method === 'POST') {
      const item = state.items.find((i) => i._id === b.itemId);
      if (!item) return fail(404, 'Item not found');
      if (item.owner === 'me') return fail(400, 'You cannot borrow your own item');
      const s = new Date(b.startDate), e = new Date(b.endDate);
      if (!(s <= e)) return fail(400, 'End date must be on or after the start date');
      if (state.requests.some((r) => r.item === item._id && BLOCKING.includes(r.status) && new Date(r.startDate) <= e && s <= new Date(r.endDate))) return fail(409, 'Those dates overlap an existing booking');
      if (state.requests.some((r) => r.item === item._id && r.borrower === 'me' && r.status === 'pending' && new Date(r.startDate) <= e && s <= new Date(r.endDate))) return fail(409, 'You already have a pending request for these dates');
      const r = { _id: nid('q'), item: item._id, borrower: 'me', startDate: s.toISOString(), endDate: e.toISOString(), message: b.message || '', status: 'pending', reviewed: false, createdAt: new Date().toISOString(), history: [] };
      state.requests.push(r);
      return ok({ request: shapeReq(r, 'borrower') }, null, 201);
    }
    if (third === 'status') {
      const r = state.requests.find((x) => x._id === id);
      const f = FLOW[b.action];
      if (!r || !f) return fail(404, 'Request not found');
      const owner = mineOwner(r);
      const isBorrower = r.borrower === 'me';
      const allowed = f.by === 'either' ? (owner || isBorrower) && !(b.action === 'cancel' && r.status === 'pending' && owner) : f.by === 'owner' ? owner : isBorrower;
      if (!allowed) return fail(403, 'You are not allowed to do that');
      if (!f.from.includes(r.status)) return fail(409, `Cannot ${b.action} a request that is ${r.status}`);
      if (b.action === 'approve' && state.requests.some((x) => x !== r && x.item === r.item && BLOCKING.includes(x.status) && new Date(x.startDate) <= new Date(r.endDate) && new Date(r.startDate) <= new Date(x.endDate))) return fail(409, 'Those dates overlap an approved booking');
      r.status = f.to; r.history.push({ status: f.to, at: new Date().toISOString() });
      const title = state.items.find((i) => i._id === r.item).title;
      if (b.action === 'approve') notify(`Your request for "${title}" was approved`, 'request_approved');
      if (b.action === 'reject') notify(`Your request for "${title}" was rejected`, 'request_rejected');
      if (b.action === 'complete') notify(`"${title}" was returned. You can now leave a review`, 'request_completed');
      return ok({ request: shapeReq(r, owner ? 'owner' : 'borrower') });
    }
    if (third === 'meetup' && method === 'PATCH') {
      const r = state.requests.find((x) => x._id === id);
      if (!r) return fail(404, 'Request not found');
      if (b.action === 'accept') {
        r.meetup = { ...r.meetup, status: 'accepted', acceptedBy: 'me' };
      } else {
        r.meetup = { place: b.place, time: b.time, proposedBy: 'me', acceptedBy: null, status: 'proposed' };
      }
      return ok({ request: shapeReq(r, mineOwner(r) ? 'owner' : 'borrower') });
    }
    if (third === 'extend') {
      const r = state.requests.find((x) => x._id === id);
      if (!r) return fail(404, 'Request not found');
      if (method === 'POST') {
        r.extension = { requestedEndDate: new Date(b.newEndDate).toISOString(), reason: b.reason || '', status: 'pending' };
      } else if (method === 'PATCH') {
        if (b.action === 'approve' && r.extension?.requestedEndDate) {
          r.endDate = r.extension.requestedEndDate;
          r.extension.status = 'approved';
        } else {
          r.extension = { ...(r.extension || {}), status: 'declined' };
        }
      }
      return ok({ request: shapeReq(r, mineOwner(r) ? 'owner' : 'borrower') });
    }
    if (third === 'condition' && method === 'POST') {
      const r = state.requests.find((x) => x._id === id);
      if (!r) return fail(404, 'Request not found');
      const field = b.stage === 'handover' ? 'handoverCheck' : 'returnCheck';
      r[field] = { note: b.note || '', photos: [], at: new Date().toISOString() };
      return ok({ request: shapeReq(r, mineOwner(r) ? 'owner' : 'borrower') });
    }
  }

  if (a === 'reviews' && method === 'POST') {
    const r = state.requests.find((x) => x._id === b.requestId);
    if (!r || r.status !== 'completed') return fail(400, 'You can only review completed transactions');
    if (r.reviewed) return fail(409, 'You already reviewed this transaction');
    r.reviewed = true;
    return ok({ review: { rating: b.rating } }, null, 201);
  }

  if (a === 'wishlist') {
    if (!id) { const ids = state.items.filter((i) => state.saved.has(i._id) && i.status === 'active').map((i) => i._id); return ok({ items: ids.map((x) => shapeItem(state.items.find((i) => i._id === x))), ids }); }
    if (method === 'POST') { state.saved.add(id); return ok({}, null, 201); }
    if (method === 'DELETE') { state.saved.delete(id); return ok({}); }
  }

  if (a === 'notifications') {
    if (id === 'unread-count') return ok({ unread: unread() });
    if (id === 'read-all') { state.notes.forEach((n) => { n.read = true; }); return ok({}); }
    if (third === 'read') { const n = state.notes.find((x) => x._id === id); if (n) n.read = true; return ok({}); }
    return ok({ notifications: state.notes, unread: unread() });
  }

  if (a === 'reports' && method === 'POST') {
    state.reports.unshift({ _id: nid('p'), reason: b.reason, details: b.details || '', status: 'open', createdAt: new Date().toISOString(), reporter: 'Aarav Shah', item: b.itemId });
    return ok({ report: {} }, null, 201);
  }

  if (a === 'admin') {
    if (role !== 'admin') return fail(403, 'Admins only');
    if (id === 'stats') {
      const by = (s) => state.requests.filter((r) => r.status === s).length;
      return ok({ users: Object.keys(USERS).length + 38, suspended: state.suspended.size, activeItems: state.items.filter((i) => i.status === 'active').length + 49, removedItems: state.items.filter((i) => i.status === 'removed').length + 6, openReports: state.reports.filter((r) => r.status === 'open').length, requests: { completed: by('completed') + 29, active: by('active'), pending: by('pending') }, totalRequests: state.requests.length + 39 });
    }
    if (id === 'users') {
      if (third) { const [, , uid, ] = seg; if (method === 'PATCH') { b.suspended ? state.suspended.add(uid) : state.suspended.delete(uid); return ok({ user: { _id: uid, isSuspended: !!b.suspended } }); } }
      let l = [...Object.values(USERS).map((x) => ({ _id: x._id, name: x.name, email: `${x._id}@bmsit.in`, college: x.college, role: 'student', createdAt: x.createdAt })), { _id: 'a1', name: 'Campus Admin', email: 'admin@bmsit.in', college: 'BorrowBox', role: 'admin', createdAt: iso(-160) }].map((x) => ({ ...x, isSuspended: state.suspended.has(x._id) }));
      if (q.q) l = l.filter((x) => (x.name + x.email).toLowerCase().includes(q.q.toLowerCase()));
      const { slice, meta } = page(l, q); return ok({ users: slice }, meta);
    }
    if (id === 'items') {
      if (method === 'DELETE') { const i = state.items.find((x) => x._id === third); if (i) i.status = 'removed'; return ok({}); }
      let l = state.items.map((i) => ({ ...shapeItem(i), createdAt: i.createdAt }));
      if (q.q) l = l.filter((i) => i.title.toLowerCase().includes(q.q.toLowerCase()));
      const { slice, meta } = page(l, q); return ok({ items: slice }, meta);
    }
    if (id === 'requests') {
      const l = state.requests.map((r) => ({ ...shapeReq(r, 'owner'), item: { title: brief(r.item).title }, owner: pub(state.items.find((i) => i._id === r.item).owner) }));
      const { slice, meta } = page(l, q); return ok({ requests: slice }, meta);
    }
    if (id === 'reports') {
      if (method === 'PATCH') {
        const rep = state.reports.find((x) => x._id === third);
        if (rep) { rep.status = b.action === 'resolve' ? 'resolved' : 'dismissed'; if (b.action === 'resolve' && b.removeListing) { const i = state.items.find((x) => x._id === rep.item); if (i) i.status = 'removed'; } }
        return ok({ report: rep });
      }
      const l = state.reports.map((r) => { const i = state.items.find((x) => x._id === r.item); return { ...r, reporter: { name: r.reporter }, item: { _id: i._id, title: i.title, status: i.status, owner: { name: pub(i.owner).name } } }; });
      const { slice, meta } = page(l, q); return ok({ reports: slice }, meta);
    }
  }
  return fail(404, 'Not found');
}

export const setDemoRole = (r) => { role = r === 'admin' ? 'admin' : r === 'none' ? 'none' : 'student'; };

export function installDemo() {
  reset();
  // Start as a visitor; the DemoBar (or the login form) signs in as the sample student or admin.
  role = 'none';
  api.defaults.adapter = async (config) => {
    await new Promise((r) => setTimeout(r, 120)); // a little latency so loading skeletons are visible
    const url = new URL(config.url, 'http://x');
    const q = { ...Object.fromEntries(url.searchParams), ...(config.params || {}) };
    const b = body(config);
    if (config.url === '/auth/login') role = (b.email || '').startsWith('admin') ? 'admin' : 'student';
    // A stored token from a previous visit means "signed in as the student".
    if (config.headers?.Authorization && role === 'none') role = 'student';
    const res = route((config.method || 'get').toUpperCase(), url.pathname, q, b);
    const response = { data: res.body, status: res.status, statusText: String(res.status), headers: {}, config, request: {} };
    if (res.status >= 400) throw new AxiosError(res.body.message, 'ERR_BAD_REQUEST', config, {}, response);
    return response;
  };
  void axios;
}
