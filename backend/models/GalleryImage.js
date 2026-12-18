import mongoose from 'mongoose';
import { validateImageLocation } from './schemaHelpers.js';

const galleryImageSchema = new mongoose.Schema({
  imageUrl: {
    type: String,
    required: true,
    trim: true,
    maxlength: 2048,
    validate: { validator: validateImageLocation, message: 'Image must be an HTTP(S) URL or a safe /uploads/ path.' },
  },
  imageFile: { type: mongoose.Schema.Types.ObjectId, ref: 'StoredImage', default: null },
  category: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  displayOrder: {
    type: Number,
    default: 0,
    min: 0,
    max: 100000,
    validate: { validator: Number.isInteger, message: 'Display order must be a whole number.' },
  },
  isActive: { type: Boolean, default: true, required: true },
}, { timestamps: true, collection: 'gallery_images' });

galleryImageSchema.index({ isActive: 1, category: 1, displayOrder: 1 }, { name: 'gallery_listing' });

const GalleryImage = mongoose.models.GalleryImage
  || mongoose.model('GalleryImage', galleryImageSchema);
export default GalleryImage;
