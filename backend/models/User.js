import mongoose from 'mongoose';
import { emailPattern } from './schemaHelpers.js';

function removeSensitiveFields(_document, result) {
  delete result.passwordHash;
  delete result.__v;
  return result;
}

const userSchema = new mongoose.Schema({
  fullName: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 120,
  },
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    maxlength: 254,
    match: [emailPattern, 'Email must be a valid email address.'],
  },
  // Only a bcrypt hash belongs here. Never persist a plaintext password.
  passwordHash: {
    type: String,
    required: true,
    select: false,
    minlength: 20,
    maxlength: 512,
  },
  role: {
    type: String,
    enum: ['owner', 'customer'],
    default: 'customer',
    required: true,
  },
  accountStatus: {
    type: String,
    enum: ['active', 'inactive', 'suspended'],
    default: 'active',
    required: true,
  },
}, {
  timestamps: true,
  collection: 'users',
  toJSON: { transform: removeSensitiveFields },
  toObject: { transform: removeSensitiveFields },
});

userSchema.index({ email: 1 }, { unique: true, name: 'user_email_unique' });
userSchema.index(
  { role: 1 },
  {
    unique: true,
    partialFilterExpression: { role: 'owner' },
    name: 'user_single_owner',
  },
);

const User = mongoose.models.User || mongoose.model('User', userSchema);
export default User;
