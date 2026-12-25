import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
  {
    // A review always belongs to one completed borrow request, which is what makes it "verified".
    request: { type: mongoose.Schema.Types.ObjectId, ref: 'BorrowRequest', required: true },
    item: { type: mongoose.Schema.Types.ObjectId, ref: 'Item', required: true },
    reviewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reviewee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    rating: { type: Number, required: true, min: 1, max: 5, validate: { validator: Number.isInteger, message: 'Rating must be a whole number' } },
    comment: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { timestamps: true }
);

// One review per person per transaction: the database itself refuses a second one.
reviewSchema.index({ request: 1, reviewer: 1 }, { unique: true });
reviewSchema.index({ reviewee: 1, createdAt: -1 });

export default mongoose.model('Review', reviewSchema);
