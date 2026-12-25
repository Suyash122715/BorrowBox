import mongoose from 'mongoose';

export const NOTIFICATION_TYPES = [
  'request_received', 'request_approved', 'request_rejected', 'request_cancelled',
  'handed_over', 'return_requested', 'completed', 'review_received', 'listing_removed',
  'message_received', 'meetup_proposed', 'meetup_accepted',
  'due_tomorrow', 'due_today', 'overdue',
  'extension_requested', 'extension_approved', 'extension_declined',
  'condition_logged',
];

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    message: { type: String, required: true, maxlength: 300 },
    link: { type: String, default: '/dashboard' }, // in-app route to open
    read: { type: Boolean, default: false },
    // Optional deduplication key (e.g. "due_tomorrow:<requestId>:<YYYY-MM-DD>").
    dedupeKey: { type: String, default: null },
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, read: 1, createdAt: -1 });
notificationSchema.index({ dedupeKey: 1 }, { unique: true, partialFilterExpression: { dedupeKey: { $type: 'string' } } });

export default mongoose.model('Notification', notificationSchema);
