import { createHash, randomUUID } from 'node:crypto';
import { mkdir, open, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileTypeFromBuffer } from 'file-type';
import sharp from 'sharp';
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

function configuredDirectory() {
  const directory = path.resolve(process.env.IMAGE_STORAGE_DIR
    || path.resolve(projectRoot, '..', 'ares-premium-fitness-private-media'));
  const relative = path.relative(projectRoot, directory);
  if (relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative))) {
    throw new Error('IMAGE_STORAGE_DIR must be outside the project directory.');
  }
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

async function writeExclusive(filename, buffer) {
  await mkdir(imageStorageDirectory, { recursive: true, mode: 0o700 });
  const filePath = safeFilePath(filename);
  const handle = await open(filePath, 'wx', 0o600);
  let writeError;
  try { await handle.writeFile(buffer); } catch (error) { writeError = error; }
  finally { await handle.close(); }
  if (writeError) {
    await unlink(filePath).catch(() => {});
    throw writeError;
  }
  return filePath;
}

export async function storeUploadedImage(file, uploadedBy) {
  if (!file) throw Object.assign(new Error('An image file is required in the "image" field.'), { statusCode: 400 });
  if (file.size > MAX_IMAGE_BYTES) throw Object.assign(new Error('Image must be no larger than 5 MB.'), { statusCode: 413 });
  const decoded = await decodeImage(file.buffer, file.mimetype);
  const filename = `${randomUUID()}.${decoded.extension}`;
  const filePath = await writeExclusive(filename, decoded.buffer);
  try {
    const image = await StoredImage.create({
      filename, mimeType: decoded.mimeType, size: decoded.buffer.length,
      width: decoded.width, height: decoded.height,
      sha256: createHash('sha256').update(decoded.buffer).digest('hex'), uploadedBy,
    });
    return image;
  } catch (error) {
    await unlink(filePath).catch(() => {});
    throw error;
  }
}

export async function safeDeleteStoredFile(filename) {
  const filePath = safeFilePath(filename);
  try { await unlink(filePath); } catch (error) { if (error.code !== 'ENOENT') throw error; }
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
  await safeDeleteStoredFile(image.filename);
  await StoredImage.deleteOne({ _id: image._id, orphanedAt: image.orphanedAt });
}

export async function cleanupUnreferencedImages(imageIds) {
  for (const id of new Set((imageIds || []).filter(Boolean).map(String))) {
    try { await cleanupStoredImageIfUnreferenced(id); }
    catch (error) { console.error('Stored image cleanup deferred:', error.message); }
  }
}
