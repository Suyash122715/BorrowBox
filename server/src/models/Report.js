import mongoose from 'mongoose';

export const REPORT_REASONS = ['inappropriate', 'misleading', 'suspicious', 'prohibited', 'harassment', 'spam', 'other'];

const reportSchema = new mongoose.Schema(
  {
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    targetType: { type: String, enum: ['item', 'conversation'], default: 'item' },
    item: { type: mongoose.Schema.Types.ObjectId, ref: 'Item', default: null },
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', default: null },
    // Snapshot of the last 20 messages when a conversation is reported. Admins see messages only here.
    evidence: [{
      senderName: { type: String, default: '' },
      senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      text: { type: String, default: '' },
      kind: { type: String, default: 'user' },
      createdAt: { type: Date },
      _id: false,
    }],
    reason: { type: String, enum: REPORT_REASONS, required: true },
    details: { type: String, trim: true, maxlength: 500, default: '' },
    status: { type: String, enum: ['open', 'resolved', 'dismissed'], default: 'open' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
  },
  { timestamps: true }
);

// One report per person per listing, and one per person per conversation.
reportSchema.index({ reporter: 1, item: 1 }, { unique: true, partialFilterExpression: { item: { $type: 'objectId' } } });
reportSchema.index({ reporter: 1, conversation: 1 }, { unique: true, partialFilterExpression: { conversation: { $type: 'objectId' } } });
reportSchema.index({ status: 1, createdAt: -1 });

export default mongoose.model('Report', reportSchema);
