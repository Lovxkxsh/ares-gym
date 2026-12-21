import mongoose from 'mongoose';
import GalleryImage from '../models/GalleryImage.js';
import StoredImage from '../models/StoredImage.js';
import Trainer from '../models/Trainer.js';
import { recordAdminActivity } from '../services/adminAuditService.js';
import { cleanupStoredImageIfUnreferenced, storeUploadedImage } from '../services/imageStorageService.js';

const imageUrl = (image) => image.secureUrl || `/api/media/${image.filename}`;

function validGalleryMetadata(body) {
  const allowed = new Set(['category', 'title', 'displayOrder', 'isActive']);
  if (!body || Object.keys(body).some((key) => !allowed.has(key))) return false;
  return typeof body.category === 'string' && body.category.trim().length >= 2 && body.category.trim().length <= 80
    && typeof body.title === 'string' && body.title.trim().length >= 1 && body.title.trim().length <= 160
    && (body.displayOrder === undefined || (Number.isInteger(Number(body.displayOrder)) && Number(body.displayOrder) >= 0 && Number(body.displayOrder) <= 100000))
    && (body.isActive === undefined || ['true', 'false'].includes(String(body.isActive)));
}

async function storeAndReference(request, record, field, refField, eventName) {
  const previousId = record[refField];
  let stored;
  try {
    stored = await storeUploadedImage(request.file, request.authUser._id);
    record[field] = imageUrl(stored);
    record[refField] = stored._id;
    await record.save();
  } catch (error) {
    if (stored) await cleanupStoredImageIfUnreferenced(stored._id).catch((cleanupError) => {
      console.error('New image cleanup deferred:', cleanupError.message);
    });
    throw error;
  }

  if (previousId) {
    try { await cleanupStoredImageIfUnreferenced(previousId); }
    catch (error) { console.error('Replaced image cleanup deferred:', error.message); }
  }
  await recordAdminActivity(request, {
    action: eventName,
    targetResource: field === 'profileImage' ? 'trainer' : 'galleryImage',
    targetResourceId: record._id,
    metadata: { mimeType: stored.mimeType, size: stored.size },
  });
  return stored;
}

function sendMissing(response, resource) {
  response.status(404).json({ status: 'error', message: `${resource} was not found.` });
}

export async function uploadTrainerProfileImage(request, response) {
  if (!mongoose.isValidObjectId(request.params.id)) return response.status(400).json({ status: 'error', message: 'Invalid resource identifier.' });
  const trainer = await Trainer.findById(request.params.id);
  if (!trainer) return sendMissing(response, 'Trainer');
  const image = await storeAndReference(request, trainer, 'profileImage', 'profileImageFile', 'trainer.profile_image.replace');
  response.json({ item: { id: String(trainer._id), profileImage: imageUrl(image) } });
}

export async function uploadGalleryImage(request, response) {
  if (!validGalleryMetadata(request.body)) {
    return response.status(400).json({ status: 'error', message: 'Provide valid gallery category and title fields.' });
  }
  const image = await storeUploadedImage(request.file, request.authUser._id);
  let galleryRecord;
  try {
    galleryRecord = await GalleryImage.create({
      imageUrl: imageUrl(image), imageFile: image._id,
      category: request.body.category.trim(), title: request.body.title.trim(),
      ...(request.body.displayOrder === undefined ? {} : { displayOrder: Number(request.body.displayOrder) }),
      ...(request.body.isActive === undefined ? {} : { isActive: request.body.isActive === 'true' || request.body.isActive === true }),
    });
  } catch (error) {
    await cleanupStoredImageIfUnreferenced(image._id).catch(() => {});
    throw error;
  }
  await recordAdminActivity(request, {
    action: 'galleryImage.upload', targetResource: 'galleryImage', targetResourceId: galleryRecord._id,
    metadata: { mimeType: image.mimeType, size: image.size },
  });
  response.status(201).json({ item: { id: String(galleryRecord._id), imageUrl: imageUrl(image), category: galleryRecord.category,
    title: galleryRecord.title, displayOrder: galleryRecord.displayOrder, isActive: galleryRecord.isActive } });
}

export async function replaceGalleryImage(request, response) {
  if (!mongoose.isValidObjectId(request.params.id)) return response.status(400).json({ status: 'error', message: 'Invalid resource identifier.' });
  const record = await GalleryImage.findById(request.params.id);
  if (!record) return sendMissing(response, 'Gallery image');
  const image = await storeAndReference(request, record, 'imageUrl', 'imageFile', 'galleryImage.image.replace');
  response.json({ item: { id: String(record._id), imageUrl: imageUrl(image) } });
}

export async function servePublicImage(request, response) {
  const { filename } = request.params;
  const image = await StoredImage.findOne({ filename }).lean();
  if (!image) return sendMissing(response, 'Image');
  const [trainer, gallery] = await Promise.all([
    Trainer.exists({ isActive: true, profileImageFile: image._id }),
    GalleryImage.exists({ isActive: true, imageFile: image._id }),
  ]);
  if (!trainer && !gallery) return sendMissing(response, 'Image');
  response.set({
    'Content-Type': image.mimeType,
    'Content-Length': String(image.size),
    'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': 'inline',
    'Cache-Control': 'public, max-age=300',
  });
  if (image.secureUrl) {
    return response.redirect(image.secureUrl);
  }
  const { imageStorageDirectory, isStoredImageFilename } = await import('../services/imageStorageService.js');
  if (!isStoredImageFilename(filename)) return sendMissing(response, 'Image');
  response.sendFile(filename, { root: imageStorageDirectory, dotfiles: 'deny' }, (error) => {
    if (error && !response.headersSent) sendMissing(response, 'Image');
  });
}
