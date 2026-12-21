import mongoose from 'mongoose';

const storedImageSchema = new mongoose.Schema({
  filename: { type: String, required: true, unique: true, immutable: true, match: /^[0-9a-f-]{36}\.(jpg|png|webp)$/ },
  mimeType: { type: String, enum: ['image/jpeg', 'image/png', 'image/webp'], required: true },
  size: { type: Number, required: true, min: 1, max: 5 * 1024 * 1024 },
  width: { type: Number, required: true, min: 1, max: 10000 },
  height: { type: Number, required: true, min: 1, max: 10000 },
  sha256: { type: String, required: true, match: /^[a-f0-9]{64}$/ },
  cloudinaryPublicId: { type: String, default: null },
  secureUrl: { type: String, default: null },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  orphanedAt: { type: Date, default: null },
}, { timestamps: true, collection: 'stored_images' });

const StoredImage = mongoose.models.StoredImage || mongoose.model('StoredImage', storedImageSchema);
export default StoredImage;
