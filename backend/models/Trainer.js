import mongoose from 'mongoose';
import { validateImageLocation } from './schemaHelpers.js';

const trainerSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  designation: { type: String, required: true, trim: true, maxlength: 120 },
  biography: { type: String, required: true, trim: true, maxlength: 5000 },
  profileImage: {
    type: String,
    required: true,
    trim: true,
    maxlength: 2048,
    validate: { validator: validateImageLocation, message: 'Profile image must be an HTTP(S) URL or a safe /uploads/ path.' },
  },
  profileImageFile: { type: mongoose.Schema.Types.ObjectId, ref: 'StoredImage', default: null },
  achievements: {
    type: [{ type: String, trim: true, maxlength: 300 }],
    default: [],
    validate: { validator: (items) => items.length <= 50, message: 'A trainer may have at most 50 achievements.' },
  },
  trainingServices: {
    type: [{ type: String, trim: true, maxlength: 200 }],
    default: [],
    validate: { validator: (items) => items.length <= 50, message: 'A trainer may offer at most 50 training services.' },
  },
  displayOrder: {
    type: Number,
    default: 0,
    min: 0,
    max: 100000,
    validate: { validator: Number.isInteger, message: 'Display order must be a whole number.' },
  },
  isActive: { type: Boolean, default: true, required: true },
}, { timestamps: true, collection: 'trainers' });

trainerSchema.index({ isActive: 1, displayOrder: 1 }, { name: 'trainer_listing' });

const Trainer = mongoose.models.Trainer || mongoose.model('Trainer', trainerSchema);
export default Trainer;
