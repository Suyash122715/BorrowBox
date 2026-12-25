// Creates (or promotes) the single admin account. Admin can never be chosen at public signup.
// Usage: ADMIN_EMAIL=admin@college.edu ADMIN_PASSWORD='Strong#Pass1' npm run create-admin
import dns from 'node:dns';

dns.setServers(['8.8.8.8', '8.8.4.4']);
import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { connectDB } from '../config/db.js';

const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD in the environment.');
  process.exit(1);
}
await connectDB();
let user = await User.findOne({ email: ADMIN_EMAIL.toLowerCase() });
if (user) {
  user.role = 'admin';
  await user.save();
} else {
  user = await User.create({ name: 'Admin', email: ADMIN_EMAIL, password: ADMIN_PASSWORD, college: 'BorrowBox', department: 'Administration', year: 1, role: 'admin' });
}
console.log(`Admin ready: ${user.email}`);
await mongoose.disconnect();
