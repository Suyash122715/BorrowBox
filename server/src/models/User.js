import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { isCollegeDomainMatch } from '../utils/trust.js';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // select:false keeps the hash out of every query unless explicitly requested.
    password: { type: String, required: true, minlength: 8, select: false },
    college: { type: String, required: true, trim: true, maxlength: 100 },
    department: { type: String, required: true, trim: true, maxlength: 80 },
    year: { type: Number, required: true, min: 1, max: 6 },
    avatar: { type: String, default: '' },
    // Role is never accepted from the request body; admins are created by script only.
    role: { type: String, enum: ['student', 'admin'], default: 'student' },
    isSuspended: { type: Boolean, default: false },
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    // Contact details: select:false ensures phone never leaks in public profiles, items, or listings.
    phone: { type: String, trim: true, default: '', select: false },
    phoneShare: { type: String, enum: ['never', 'after_approval'], default: 'never' },
    blockedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

userSchema.index({ college: 1 });


userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;

  this.password = await bcrypt.hash(this.password, 12);
});


userSchema.methods.comparePassword = function comparePassword(plain) {
  return bcrypt.compare(plain, this.password);
};

// Shape returned to the user themselves: never includes the password hash.
userSchema.methods.toPublic = function toPublic() {
  return {
    _id: this._id, name: this.name, email: this.email, college: this.college,
    department: this.department, year: this.year, avatar: this.avatar, role: this.role,
    ratingAvg: this.ratingAvg, ratingCount: this.ratingCount, createdAt: this.createdAt,
    phone: this.phone || '', phoneShare: this.phoneShare || 'never',
    collegeDomainVerified: isCollegeDomainMatch(this.email),
  };
};

export default mongoose.model('User', userSchema);
