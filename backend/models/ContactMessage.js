import mongoose from 'mongoose';
import { emailPattern, validatePhoneNumber } from './schemaHelpers.js';

const contactMessageSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    maxlength: 254,
    match: [emailPattern, 'Email must be a valid email address.'],
  },
  phone: {
    type: String,
    trim: true,
    maxlength: 30,
    validate: { validator: validatePhoneNumber, message: 'Phone number must contain 7 to 15 digits.' },
  },
  subject: { type: String, required: true, trim: true, minlength: 2, maxlength: 200 },
  message: { type: String, required: true, trim: true, minlength: 1, maxlength: 5000 },
  isRead: { type: Boolean, default: false, required: true },
}, { timestamps: true, collection: 'contact_messages' });

contactMessageSchema.index({ isRead: 1, createdAt: -1 }, { name: 'contact_message_inbox' });

const ContactMessage = mongoose.models.ContactMessage
  || mongoose.model('ContactMessage', contactMessageSchema);
export default ContactMessage;
