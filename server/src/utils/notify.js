import Notification from '../models/Notification.js';

// Creates an in-app notification. It never throws: a failed notification must not
// make the action that triggered it (approving a request, say) fail.
export async function notify(user, type, message, link = '/dashboard') {
  try {
    await Notification.create({ user, type, message, link });
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') console.error('Notification failed:', err.message);
  }
}
