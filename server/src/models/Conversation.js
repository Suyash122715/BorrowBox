import mongoose from 'mongoose';

const conversationSchema = new mongoose.Schema(
  {
    // Always sorted as strings before saving so (A, B) and (B, A) match the same document.
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],
    // Optional when a conversation starts from a Wanted post before linking a listing.
    item: { type: mongoose.Schema.Types.ObjectId, ref: 'Item', default: null },
    wantedPost: { type: mongoose.Schema.Types.ObjectId, ref: 'WantedPost', default: null },
    // Optional link to a borrow request created for this item between these two users.
    request: { type: mongoose.Schema.Types.ObjectId, ref: 'BorrowRequest', default: null },
    lastMessageText: { type: String, default: '' },
    lastMessageSender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    lastMessageAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Fast inbox lookup for a user, ordered by newest activity.
conversationSchema.index({ participants: 1, lastMessageAt: -1 });
// One conversation per (item, pair of users) so "Ask a question" and request chat reuse it.
conversationSchema.index({ item: 1, participants: 1 });
conversationSchema.index({ request: 1 });

export default mongoose.model('Conversation', conversationSchema);
