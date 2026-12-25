import mongoose from 'mongoose';

export const CATEGORIES = ['Books', 'Electronics', 'Academic Tools', 'Sports', 'Accessories', 'Other'];
export const CONDITIONS = ['New', 'Like new', 'Good', 'Fair'];

const itemSchema = new mongoose.Schema(
  {
    // Owner is a reference, not a copy: name/avatar/college are populated when read.
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 1000 },
    category: { type: String, required: true, enum: CATEGORIES },
    condition: { type: String, required: true, enum: CONDITIONS },
    // 0 means free. Paid items must have a positive price (enforced below).
    pricePerDay: { type: Number, default: 0, min: 0, max: 10000 },
    images: { type: [String], validate: [(v) => v.length >= 1 && v.length <= 5, 'Add between 1 and 5 images'] },
    location: { type: String, required: true, trim: true, maxlength: 100 },
    // Window in which the owner is willing to lend. Individual bookings (Stage 4) fall inside it.
    availableFrom: { type: Date, required: true },
    availableTo: {
      type: Date, required: true,
      validate: { validator(v) { return !this.availableFrom || v >= this.availableFrom; }, message: 'End date must be on or after the start date' },
    },
    instructions: { type: String, trim: true, maxlength: 500, default: '' },
    isAvailable: { type: Boolean, default: true }, // owner can pause a listing
    status: { type: String, enum: ['active', 'removed'], default: 'active' }, // soft delete keeps history
    views: { type: Number, default: 0 },
    requestCount: { type: Number, default: 0 }, // incremented by the borrow workflow in Stage 4
  },
  { timestamps: true, toJSON: { virtuals: true } }
);

itemSchema.index({ status: 1, category: 1, createdAt: -1 });
itemSchema.index({ status: 1, pricePerDay: 1 });

export const startOfTodayUTC = () => { const d = new Date(); d.setUTCHours(0, 0, 0, 0); return d; };

// "Available" = owner has not paused it, it is live, and its lending window has not ended.
// Stage 4 extends this with "not currently on loan".
itemSchema.virtual('available').get(function available() {
  return this.isAvailable && this.status === 'active' && this.availableTo >= startOfTodayUTC();
});

export default mongoose.model('Item', itemSchema);
