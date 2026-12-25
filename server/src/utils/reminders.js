import BorrowRequest from '../models/BorrowRequest.js';
import Notification from '../models/Notification.js';
import { today } from './dateRange.js';

/**
 * Pure helper: decides which reminder (if any) applies to an active request.
 * Returns { type: 'due_tomorrow' | 'due_today' | 'overdue', message, dayKey } or null.
 */
export function classifyReminder(request, nowDay = today()) {
  if (!request || request.status !== 'active') return null;
  const end = new Date(request.endDate);
  end.setUTCHours(0, 0, 0, 0);
  const diffDays = Math.round((end - nowDay) / 864e5);
  const title = request.itemTitle || 'an item';
  const dayKey = nowDay.toISOString().slice(0, 10);

  if (diffDays === 1) {
    return {
      type: 'due_tomorrow',
      message: `"${title}" is due back tomorrow.`,
      dedupeKey: `due_tomorrow:${request._id}:${dayKey}`,
    };
  }
  if (diffDays === 0) {
    return {
      type: 'due_today',
      message: `"${title}" is due back today.`,
      dedupeKey: `due_today:${request._id}:${dayKey}`,
    };
  }
  if (diffDays < 0) {
    const daysLate = Math.abs(diffDays);
    return {
      type: 'overdue',
      message: `"${title}" is overdue by ${daysLate} day${daysLate > 1 ? 's' : ''}. Please arrange return.`,
      dedupeKey: `overdue:${request._id}:${dayKey}`,
    };
  }
  return null;
}

/**
 * Sends a reminder notification only if the same dedupeKey has not been sent yet.
 * Safe to call repeatedly (e.g. when Render's free server wakes from sleep).
 */
async function sendReminderOnce(userId, reminder) {
  try {
    const exists = await Notification.exists({ dedupeKey: reminder.dedupeKey });
    if (exists) return false;
    await Notification.create({
      user: userId,
      type: reminder.type,
      message: reminder.message,
      link: '/dashboard',
      dedupeKey: reminder.dedupeKey,
    });
    return true;
  } catch (err) {
    // Ignore duplicate key races (11000).
    if (err.code !== 11000 && process.env.NODE_ENV !== 'test') {
      console.error('Reminder failed:', err.message);
    }
    return false;
  }
}

/**
 * Scans active requests and creates due_tomorrow / due_today / overdue reminders.
 * Returns the number of newly created notifications.
 */
export async function runDueReminders(nowDay = today()) {
  const active = await BorrowRequest.find({ status: 'active' }).select('_id itemTitle borrower owner endDate status');
  let sent = 0;
  for (const r of active) {
    const reminder = classifyReminder(r, nowDay);
    if (!reminder) continue;
    if (await sendReminderOnce(r.borrower, reminder)) sent += 1;
    // Also notify the owner once overdue.
    if (reminder.type === 'overdue') {
      const ownerReminder = {
        ...reminder,
        message: `Your item "${r.itemTitle || 'an item'}" is overdue by ${Math.abs(Math.round((new Date(r.endDate).setUTCHours(0, 0, 0, 0) - nowDay) / 864e5))} day(s).`,
        dedupeKey: `${reminder.dedupeKey}:owner`,
      };
      if (await sendReminderOnce(r.owner, ownerReminder)) sent += 1;
    }
  }
  return sent;
}

// Interval handle so it runs safely on a single free-tier instance.
let timer = null;
export function startReminderJob() {
  if (process.env.NODE_ENV === 'test' || timer) return;
  // Run shortly after startup (catches up after Render free-tier sleep) and every 6 hours.
  setTimeout(() => { runDueReminders().catch(() => {}); }, 5000);
  timer = setInterval(() => { runDueReminders().catch(() => {}); }, 6 * 60 * 60 * 1000);
  if (timer.unref) timer.unref();
}
