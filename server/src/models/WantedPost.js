import mongoose from 'mongoose';
import { CATEGORIES } from './Item.js';

const wantedPostSchema = new mongoose.Schema(
  {
    requester: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
    category: { type: String, enum: CATEGORIES, required: true },
    notes: { type: String, trim: true, maxlength: 300, default: '' },
    neededBy: { type: Date, required: true },
    campusArea: { type: String, required: true, trim: true, maxlength: 100 },
    status: { type: String, enum: ['open', 'closed'], default: 'open' },
  },
  { timestamps: true }
);

wantedPostSchema.index({ status: 1, neededBy: 1, createdAt: -1 });
wantedPostSchema.index({ requester: 1, createdAt: -1 });

export default mongoose.model('WantedPost', wantedPostSchema);
