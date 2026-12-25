import mongoose from 'mongoose';
import { STATUSES } from '../utils/requestWorkflow.js';

const requestSchema = new mongoose.Schema(
  {
    item: { type: mongoose.Schema.Types.ObjectId, ref: 'Item', required: true },
    borrower: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // The item's owner at request time. Items never change owner, and storing it makes
    // "incoming requests" a single indexed query instead of a join.
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    itemTitle: { type: String, default: '' }, // title at request time, used in notifications and history
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    message: { type: String, trim: true, maxlength: 300, default: '' },
    status: { type: String, enum: STATUSES, default: 'pending' },
    // Price is copied because the owner may change the listing price later; history must not change.
    pricePerDay: { type: Number, default: 0, min: 0 },
    // Full audit trail: every transition with who did it and when.
    history: [{ status: String, by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, at: { type: Date, default: Date.now }, _id: false }],
    // Pickup/return coordination agreed between lender and borrower.
    meetup: {
      place: { type: String, trim: true, maxlength: 140, default: '' },
      time: { type: Date, default: null },
      proposedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      acceptedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      status: { type: String, enum: ['none', 'proposed', 'accepted'], default: 'none' },
      updatedAt: { type: Date, default: null },
    },
    // Loan extension request (borrower asks, owner approves or declines).
    extension: {
      requestedEndDate: { type: Date, default: null },
      reason: { type: String, trim: true, maxlength: 300, default: '' },
      status: { type: String, enum: ['none', 'pending', 'approved', 'declined'], default: 'none' },
      requestedAt: { type: Date, default: null },
      decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      decidedAt: { type: Date, default: null },
    },
    // Handover and return condition checks (note + up to 3 photos each).
    handoverCheck: {
      note: { type: String, trim: true, maxlength: 400, default: '' },
      photos: [{ type: String }],
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      at: { type: Date, default: null },
    },
    returnCheck: {
      note: { type: String, trim: true, maxlength: 400, default: '' },
      photos: [{ type: String }],
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      at: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

// Conflict checks filter by item + blocking status + date range.
requestSchema.index({ item: 1, status: 1, startDate: 1, endDate: 1 });
requestSchema.index({ borrower: 1, status: 1, createdAt: -1 });
requestSchema.index({ owner: 1, status: 1, createdAt: -1 });

export default mongoose.model('BorrowRequest', requestSchema);
