import mongoose from 'mongoose';

const membershipPlanSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    minlength: 2,
    maxlength: 100,
  },
  durationMonths: {
    type: Number,
    required: true,
    min: 1,
    max: 120,
    validate: { validator: Number.isInteger, message: 'Duration must be a whole number of months.' },
  },
  price: {
    type: Number,
    required: true,
    min: 0,
    max: 100000000,
    validate: { validator: Number.isInteger, message: 'Price must be a whole number.' },
  },
  description: { type: String, required: true, trim: true, maxlength: 1000 },
  features: {
    type: [{ type: String, trim: true, maxlength: 300 }],
    default: [],
    validate: { validator: (items) => items.length <= 50, message: 'A plan may have at most 50 features.' },
  },
  isActive: { type: Boolean, default: true, required: true },
  displayOrder: {
    type: Number,
    default: 0,
    min: 0,
    max: 100000,
    validate: { validator: Number.isInteger, message: 'Display order must be a whole number.' },
  },
}, { timestamps: true, collection: 'membership_plans' });

membershipPlanSchema.index({ name: 1 }, { unique: true, name: 'membership_plan_name_unique' });
membershipPlanSchema.index({ isActive: 1, displayOrder: 1 }, { name: 'membership_plan_listing' });

const MembershipPlan = mongoose.models.MembershipPlan
  || mongoose.model('MembershipPlan', membershipPlanSchema);
export default MembershipPlan;
