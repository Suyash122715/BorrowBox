import dns from 'node:dns';

dns.setServers(['8.8.8.8', '8.8.4.4']);

import 'dotenv/config';
import app from './app.js';
import { connectDB } from './config/db.js';
import { startReminderJob } from './utils/reminders.js';

const PORT = process.env.PORT || 5000;
if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not set. See server/.env.example');

connectDB()
  .then(() => {
    startReminderJob();
    app.listen(PORT, () => console.log(`BorrowBox API listening on port ${PORT}`));
  })
  .catch((err) => { console.error(err.message); process.exit(1); });
