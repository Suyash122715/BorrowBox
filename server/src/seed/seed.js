// Fills the database with demo students and listings so the app looks populated.
// Usage: npm run seed          (adds demo data, safe to re-run)
//        npm run seed -- --reset   (removes previous demo data first)
// Demo users all share the password below and use the @demo.borrowbox.test domain.
import dns from 'node:dns';

dns.setServers(['8.8.8.8', '8.8.4.4']);
import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Item from '../models/Item.js';
import { connectDB } from '../config/db.js';

const DEMO_PASSWORD = 'Demo@1234';
const DOMAIN = '@demo.borrowbox.test';
// Photos are keyword-based stock images (loremflickr). Swap any URL here for a better photo.
const photo = (keywords, lock) => `https://loremflickr.com/800/600/${keywords}?lock=${lock}`;

const users = [
  { name: 'Meera Nair', email: `meera${DOMAIN}`, college: 'BMS Institute of Technology and Management', department: 'ECE', year: 3 },
  { name: 'Aarav Shah', email: `aarav${DOMAIN}`, college: 'BMS Institute of Technology and Management', department: 'CSE', year: 1 },
  { name: 'Rohan Iyer', email: `rohan${DOMAIN}`, college: 'BMS Institute of Technology and Management', department: 'ME', year: 2 },
  { name: 'Priya Menon', email: `priya${DOMAIN}`, college: 'BMS Institute of Technology and Management', department: 'ECE', year: 4 },
  { name: 'Kabir Rao', email: `kabir${DOMAIN}`, college: 'RV College of Engineering', department: 'CSE', year: 2 },
];

const day = (n) => { const d = new Date(); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() + n); return d; };

// [ownerIndex, title, description, category, condition, pricePerDay, location, photoKeywords, instructions]
const items = [
  [0, 'Casio fx-991EX Scientific Calculator', 'Allowed in most exams. Fresh batteries, protective cover included.', 'Academic Tools', 'Like new', 0, 'Main Library', 'calculator', 'Meet at the library entrance. Return before the exam if you borrow it for a test.'],
  [0, 'Digital Multimeter (DT830B)', 'Works for voltage, current and resistance. Probes in good condition.', 'Electronics', 'Good', 15, 'ECE Block', 'multimeter', 'Handle with care; please do not measure mains voltage.'],
  [0, 'Soldering Iron Kit', 'Iron, stand, solder and a small sponge. Great for lab projects.', 'Electronics', 'Good', 20, 'ECE Block', 'soldering', 'Let it cool fully before returning.'],
  [1, 'Engineering Mathematics Textbook', 'Clean copy with a few pencil notes. Covers first-year syllabus.', 'Books', 'Good', 5, 'Block B Hostel', 'textbook', 'Pick up from my hostel desk after 5 PM.'],
  [1, 'Arduino Uno Starter Kit', 'Board, breadboard, jumper wires, LEDs and sensors.', 'Electronics', 'Like new', 30, 'CSE Block', 'arduino', 'Check the parts list together at handover.'],
  [1, 'Drafting Board and Mini Drafter', 'Used for one semester. Ideal for engineering graphics.', 'Academic Tools', 'Fair', 10, 'Block A Hostel', 'drafting', 'Please return clean and without pencil marks.'],
  [2, 'Yonex Badminton Racket', 'Lightweight racket with a fresh grip. Shuttles not included.', 'Sports', 'Good', 20, 'Sports Complex', 'badminton', 'Available evenings at the courts.'],
  [2, 'Football (Size 5)', 'Properly inflated match ball.', 'Sports', 'Good', 0, 'Sports Complex', 'football', 'Free for club practice, just return it on time.'],
  [2, 'Cycling Helmet', 'Adjustable fit, barely used.', 'Accessories', 'Like new', 10, 'Main Gate', 'bicycle,helmet', 'Please wipe the straps after use.'],
  [3, 'Operating Systems Concepts Textbook', 'Latest edition with highlighted key chapters.', 'Books', 'Good', 5, 'ECE Block', 'book,library', 'Return within the agreed dates.'],
  [3, 'Portable Phone Charger (20000 mAh)', 'Two USB ports, charges a phone about four times.', 'Electronics', 'Good', 10, 'Canteen', 'powerbank', 'Bring your own cable.'],
  [3, 'Lab Coat (Medium)', 'Washed and ironed. Suitable for chemistry and workshop labs.', 'Accessories', 'Good', 0, 'Chemistry Lab', 'labcoat', 'I can meet before your lab session.'],
  [4, 'Graphing Calculator TI-84', 'Handy for advanced maths and statistics courses.', 'Academic Tools', 'Like new', 25, 'Library', 'calculator', 'Student ID required at pickup.'],
  [4, 'Trekking Backpack (40L)', 'Padded straps and rain cover.', 'Accessories', 'Good', 35, 'Hostel Gate', 'backpack,hiking', 'Please return dry and empty.'],
];

await connectDB();
if (process.argv.includes('--reset')) {
  const old = await User.find({ email: new RegExp(`${DOMAIN.replace('.', '\\.')}$`) }).distinct('_id');
  await Item.deleteMany({ owner: { $in: old } });
  await User.deleteMany({ _id: { $in: old } });
  console.log('Previous demo data removed');
}

const docs = [];
for (const u of users) {
  // create() (not insertMany) so the password hashing hook runs.
  docs.push((await User.findOne({ email: u.email })) || (await User.create({ ...u, password: DEMO_PASSWORD })));
}
let n = 0;
for (const [o, title, description, category, condition, pricePerDay, location, kw, instructions] of items) {
  if (await Item.findOne({ owner: docs[o]._id, title })) continue;
  await Item.create({
    owner: docs[o]._id, title, description, category, condition, pricePerDay, location, instructions,
    images: [photo(kw, ++n), photo(kw, n + 100)], availableFrom: day(-2), availableTo: day(90),
    views: Math.floor(Math.random() * 40),
  });
}
console.log(`Seeded ${users.length} demo users and ${n} new listings. Demo login: meera${DOMAIN} / ${DEMO_PASSWORD}`);
await mongoose.disconnect();
