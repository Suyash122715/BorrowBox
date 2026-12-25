import mongoose from 'mongoose';

export const MESSAGE_KINDS = ['user', 'system'];

const messageSchema = new mongoose.Schema(
  {
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true },
    // Null for system messages (e.g. "Request approved").
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    text: { type: String, required: true, trim: true, maxlength: 1000 },
    kind: { type: String, enum: MESSAGE_KINDS, default: 'user' },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

messageSchema.index({ conversation: 1, createdAt: 1 });
messageSchema.index({ conversation: 1, readAt: 1, sender: 1 });

export default mongoose.model('Message', messageSchema);
