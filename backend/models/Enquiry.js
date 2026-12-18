import mongoose from 'mongoose';
import { emailPattern, validatePhoneNumber } from './schemaHelpers.js';

const enquirySchema = new mongoose.Schema({
  customerName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  phoneNumber: {
    type: String,
    required: true,
    trim: true,
    maxlength: 30,
    validate: { validator: validatePhoneNumber, message: 'Phone number must contain 7 to 15 digits.' },
  },
  email: {
    type: String,
    trim: true,
    lowercase: true,
    maxlength: 254,
    match: [emailPattern, 'Email must be a valid email address.'],
  },
  completeAddress: {
    type: String,
    required: function requiredForNewEnquiries() { return this.isNew; },
    trim: true,
    minlength: 5,
    maxlength: 500,
  },
  selectedMembershipPlan: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MembershipPlan',
    default: null,
    required: function requiredWhenNoPlanName() { return this.isNew && !this.selectedPlanName; },
  },
  selectedPlanName: {
    type: String,
    required: function requiredWhenNoPlanReference() { return this.isNew && !this.selectedMembershipPlan; },
    trim: true,
    maxlength: 120,
  },
  message: { type: String, default: '', trim: true, maxlength: 5000 },
  idempotencyKey: {
    type: String,
    select: false,
    immutable: true,
    match: /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  },
  status: {
    type: String,
    enum: ['new', 'contacted', 'converted', 'closed'],
    default: 'new',
    required: true,
  },
}, { timestamps: true, collection: 'enquiries' });

enquirySchema.index({ status: 1, createdAt: -1 }, { name: 'enquiry_status_recent' });
enquirySchema.index({ selectedMembershipPlan: 1, createdAt: -1 }, { name: 'enquiry_plan_recent' });
enquirySchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true, name: 'enquiry_idempotency_unique' });

const Enquiry = mongoose.models.Enquiry || mongoose.model('Enquiry', enquirySchema);
export default Enquiry;
