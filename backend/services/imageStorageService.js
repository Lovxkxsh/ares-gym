import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileTypeFromBuffer } from 'file-type';
import sharp from 'sharp';
import { v2 as cloudinary } from 'cloudinary';
import GalleryImage from '../models/GalleryImage.js';
import StoredImage from '../models/StoredImage.js';
import Trainer from '../models/Trainer.js';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Map([
  ['image/jpeg', { extension: 'jpg', sharpFormat: 'jpeg' }],
  ['image/png', { extension: 'png', sharpFormat: 'png' }],
  ['image/webp', { extension: 'webp', sharpFormat: 'webp' }],
]);
const projectRoot = path.resolve(import.meta.dirname, '..', '..');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

function configuredDirectory() {
  const directory = path.resolve(process.env.IMAGE_STORAGE_DIR
    || path.resolve(projectRoot, 'backend', 'uploads', 'media'));
  return directory;
}

export const imageStorageDirectory = configuredDirectory();

export function isStoredImageFilename(filename) {
  return typeof filename === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp)$/.test(filename);
}

function safeFilePath(filename) {
  if (!isStoredImageFilename(filename)) throw Object.assign(new Error('Invalid image reference.'), { statusCode: 400 });
  const target = path.resolve(imageStorageDirectory, filename);
  if (path.dirname(target) !== imageStorageDirectory) throw Object.assign(new Error('Invalid image reference.'), { statusCode: 400 });
  return target;
}

async function decodeImage(buffer, declaredMime) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 1 || buffer.length > MAX_IMAGE_BYTES) {
    throw Object.assign(new Error(`Image must be no larger than ${MAX_IMAGE_BYTES / 1024 / 1024} MB.`), { statusCode: 413 });
  }
  const detected = await fileTypeFromBuffer(buffer);
  if (!detected || !ALLOWED.has(detected.mime)) {
    throw Object.assign(new Error('Only JPEG, PNG, and WebP image files are allowed.'), { statusCode: 415 });
  }
  if (declaredMime && declaredMime !== detected.mime
    && !(detected.mime === 'image/jpeg' && declaredMime === 'image/jpg')) {
    throw Object.assign(new Error('The uploaded image content does not match its declared file type.'), { statusCode: 415 });
  }

  try {
    const decoder = sharp(buffer, { limitInputPixels: 25_000_000, failOn: 'warning', animated: false });
    const metadata = await decoder.metadata();
    if (!metadata.width || !metadata.height || metadata.width > 10000 || metadata.height > 10000
      || metadata.width * metadata.height > 25_000_000 || (metadata.pages && metadata.pages > 1)) {
      throw Object.assign(new Error('Image dimensions are too large or animated images are not supported.'), { statusCode: 400 });
    }
    const outputInfo = ALLOWED.get(detected.mime);
    const output = await sharp(buffer, { limitInputPixels: 25_000_000, failOn: 'warning' })
      .rotate()
      [outputInfo.sharpFormat]({ ...(outputInfo.sharpFormat === 'jpeg' ? { quality: 90, mozjpeg: true } : {}) })
      .toBuffer({ resolveWithObject: true });
    if (output.data.length > MAX_IMAGE_BYTES) {
      throw Object.assign(new Error('Processed image exceeds the 5 MB limit.'), { statusCode: 413 });
    }
    return { buffer: output.data, mimeType: detected.mime, extension: outputInfo.extension,
      width: output.info.width, height: output.info.height };
  } catch (error) {
    if (error.statusCode) throw error;
    throw Object.assign(new Error('The uploaded image is corrupted or cannot be decoded.'), { statusCode: 400 });
  }
}

async function uploadToCloudinary(buffer, originalFilename) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        resource_type: 'image',
        folder: 'ares-gym',
        public_id: originalFilename.replace(/\.[^/.]+$/, ''),
      },
      (error, result) => {
        if (error) reject(error);
        else resolve(result);
      }
    );
    stream.end(buffer);
  });
}

export async function storeUploadedImage(file, uploadedBy) {
  if (!file) throw Object.assign(new Error('An image file is required in the "image" field.'), { statusCode: 400 });
  if (file.size > MAX_IMAGE_BYTES) throw Object.assign(new Error('Image must be no larger than 5 MB.'), { statusCode: 413 });
  const decoded = await decodeImage(file.buffer, file.mimetype);
  const filename = `${randomUUID()}.${decoded.extension}`;

  let cloudinaryResult;
  try {
    cloudinaryResult = await uploadToCloudinary(decoded.buffer, filename);
  } catch (error) {
    throw Object.assign(new Error('Image upload to cloud storage failed.'), { statusCode: 502, cause: error });
  }

  if (!cloudinaryResult?.public_id || !cloudinaryResult?.secure_url) {
    if (cloudinaryResult?.public_id) {
      try { await cloudinary.uploader.destroy(cloudinaryResult.public_id); } catch {}
    }
    throw Object.assign(new Error('Cloudinary upload returned incomplete response.'), { statusCode: 502 });
  }

  try {
    const image = await StoredImage.create({
      filename,
      mimeType: decoded.mimeType,
      size: decoded.buffer.length,
      width: decoded.width,
      height: decoded.height,
      sha256: createHash('sha256').update(decoded.buffer).digest('hex'),
      uploadedBy,
      cloudinaryPublicId: cloudinaryResult.public_id,
      secureUrl: cloudinaryResult.secure_url,
    });
    return image;
  } catch (error) {
    try { await cloudinary.uploader.destroy(cloudinaryResult.public_id); } catch {}
    throw error;
  }
}

export async function safeDeleteStoredFile(cloudinaryPublicId) {
  if (!cloudinaryPublicId) return;
  try {
    await cloudinary.uploader.destroy(cloudinaryPublicId);
  } catch (error) {
    if (error?.http_code !== 404 && !error?.message?.includes('not found')) throw error;
  }
}

export async function cleanupStoredImageIfUnreferenced(imageId) {
  if (!imageId) return;
  const image = await StoredImage.findById(imageId);
  if (!image) return;
  const [trainerReference, galleryReference] = await Promise.all([
    Trainer.exists({ profileImageFile: image._id }),
    GalleryImage.exists({ imageFile: image._id }),
  ]);
  if (trainerReference || galleryReference) return;
  image.orphanedAt = new Date();
  await image.save();
  await safeDeleteStoredFile(image.cloudinaryPublicId);
  await StoredImage.deleteOne({ _id: image._id, orphanedAt: image.orphanedAt });
}

export async function cleanupUnreferencedImages(imageIds) {
  for (const id of new Set((imageIds || []).filter(Boolean).map(String))) {
    try { await cleanupStoredImageIfUnreferenced(id); }
    catch (error) { console.error('Stored image cleanup deferred:', error.message); }
  }
}
