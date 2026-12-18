import mongoose from 'mongoose';
import AdminAuditLog from '../models/AdminAuditLog.js';
import ContactMessage from '../models/ContactMessage.js';
import Enquiry from '../models/Enquiry.js';
import GalleryImage from '../models/GalleryImage.js';
import MembershipPlan from '../models/MembershipPlan.js';
import Trainer from '../models/Trainer.js';
import { recordAdminActivity } from '../services/adminAuditService.js';
import { cleanupUnreferencedImages } from '../services/imageStorageService.js';

function serialize(document) {
  if (!document) return null;
  const plain = typeof document.toObject === 'function' ? document.toObject() : document;
  const { _id, __v, profileImageFile, imageFile, ...fields } = plain;
  return { id: String(_id), ...fields };
}

function serializeAudit(document) {
  const audit = serialize(document);
  if (!audit) return null;
  if (audit.adminUser && typeof audit.adminUser === 'object') {
    const { _id, id, fullName, email } = audit.adminUser;
    audit.adminUser = { id: String(_id || id), fullName, email };
  }
  return audit;
}

function sendNotFound(response, resource = 'Resource') {
  response.status(404).json({ status: 'error', message: `${resource} was not found.` });
}

function sendConflict(response, message = 'The request conflicts with existing data.') {
  response.status(409).json({ status: 'error', message });
}

async function saveDocument(document, response) {
  try {
    await document.save();
    return true;
  } catch (error) {
    if (error?.code === 11000) {
      sendConflict(response, 'A record with those unique fields already exists.');
      return false;
    }
    throw error;
  }
}

async function createDocument(Model, body, response) {
  try {
    return await Model.create(body);
  } catch (error) {
    if (error?.code === 11000) {
      sendConflict(response, 'A record with those unique fields already exists.');
      return null;
    }
    throw error;
  }
}

function buildActiveFilter(filters) {
  return filters.isActive === undefined ? {} : { isActive: filters.isActive === 'true' };
}

async function sendPage(response, Model, filter, pagination, {
  sort = { createdAt: -1 },
  populate,
  transform = serialize,
} = {}) {
  let query = Model.find(filter).sort(sort).skip(pagination.skip).limit(pagination.limit).lean();
  if (populate) query = Model.find(filter).sort(sort).skip(pagination.skip).limit(pagination.limit).populate(populate).lean();
  const [documents, total] = await Promise.all([query, Model.countDocuments(filter)]);
  response.json({
    items: documents.map(transform),
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      total,
      totalPages: Math.ceil(total / pagination.limit),
    },
  });
}

export async function dashboard(_request, response) {
  const [activePlans, inactivePlans, activeTrainers, inactiveTrainers,
    activeGalleryImages, inactiveGalleryImages, newEnquiries, totalEnquiries,
    convertedEnquiries, unreadMessages, totalMessages] = await Promise.all([
    MembershipPlan.countDocuments({ isActive: true }),
    MembershipPlan.countDocuments({ isActive: false }),
    Trainer.countDocuments({ isActive: true }),
    Trainer.countDocuments({ isActive: false }),
    GalleryImage.countDocuments({ isActive: true }),
    GalleryImage.countDocuments({ isActive: false }),
    Enquiry.countDocuments({ status: 'new' }),
    Enquiry.countDocuments(),
    Enquiry.countDocuments({ status: 'converted' }),
    ContactMessage.countDocuments({ isRead: false }),
    ContactMessage.countDocuments(),
  ]);

  response.json({
    counts: {
      membershipPlans: { active: activePlans, inactive: inactivePlans },
      trainers: { active: activeTrainers, inactive: inactiveTrainers },
      galleryImages: { active: activeGalleryImages, inactive: inactiveGalleryImages },
      enquiries: { new: newEnquiries, converted: convertedEnquiries, total: totalEnquiries },
      contactMessages: { unread: unreadMessages, total: totalMessages },
    },
  });
}

export async function listMembershipPlans(request, response) {
  const filter = buildActiveFilter(request.listFilters);
  await sendPage(response, MembershipPlan, filter, request.pagination,
    { sort: { displayOrder: 1, createdAt: -1 } });
}

export async function createMembershipPlan(request, response) {
  const plan = await createDocument(MembershipPlan, request.validatedBody, response);
  if (!plan) return;
  await recordAdminActivity(request, {
    action: 'membershipPlan.create', targetResource: 'membershipPlan', targetResourceId: plan._id,
    metadata: { changedFields: Object.keys(request.validatedBody) },
  });
  response.status(201).json({ item: serialize(plan) });
}

export async function updateMembershipPlan(request, response) {
  const plan = await MembershipPlan.findById(request.params.id);
  if (!plan) return sendNotFound(response, 'Membership plan');
  const changedFields = Object.keys(request.validatedBody);
  const previousPrice = plan.price;
  plan.set(request.validatedBody);
  if (!await saveDocument(plan, response)) return;
  const metadata = { changedFields };
  if (Object.hasOwn(request.validatedBody, 'price') && previousPrice !== plan.price) {
    metadata.priceChange = { from: previousPrice, to: plan.price };
  }
  await recordAdminActivity(request, {
    action: 'membershipPlan.update', targetResource: 'membershipPlan', targetResourceId: plan._id, metadata,
  });
  response.json({ item: serialize(plan) });
}

export async function setMembershipPlanStatus(request, response) {
  const plan = await MembershipPlan.findById(request.params.id);
  if (!plan) return sendNotFound(response, 'Membership plan');
  const previousStatus = plan.isActive;
  plan.isActive = request.validatedBody.isActive;
  await plan.save();
  await recordAdminActivity(request, {
    action: plan.isActive ? 'membershipPlan.activate' : 'membershipPlan.deactivate',
    targetResource: 'membershipPlan', targetResourceId: plan._id,
    metadata: { from: previousStatus, to: plan.isActive },
  });
  response.json({ item: serialize(plan) });
}

export async function deleteMembershipPlan(request, response) {
  const plan = await MembershipPlan.findById(request.params.id);
  if (!plan) return sendNotFound(response, 'Membership plan');
  if (await Enquiry.exists({ selectedMembershipPlan: plan._id })) {
    return sendConflict(response, 'This plan is linked to enquiries. Deactivate it instead of deleting it.');
  }
  await plan.deleteOne();
  await recordAdminActivity(request, {
    action: 'membershipPlan.delete', targetResource: 'membershipPlan', targetResourceId: plan._id,
    metadata: { name: plan.name },
  });
  response.status(204).end();
}

export async function listTrainers(request, response) {
  await sendPage(response, Trainer, buildActiveFilter(request.listFilters), request.pagination,
    { sort: { displayOrder: 1, createdAt: -1 } });
}

export async function createTrainer(request, response) {
  const trainer = await createDocument(Trainer, request.validatedBody, response);
  if (!trainer) return;
  await recordAdminActivity(request, {
    action: 'trainer.create', targetResource: 'trainer', targetResourceId: trainer._id,
    metadata: { changedFields: Object.keys(request.validatedBody) },
  });
  response.status(201).json({ item: serialize(trainer) });
}

export async function updateTrainer(request, response) {
  const trainer = await Trainer.findById(request.params.id);
  if (!trainer) return sendNotFound(response, 'Trainer');
  const changedFields = Object.keys(request.validatedBody);
  const imageChanged = Object.hasOwn(request.validatedBody, 'profileImage')
    && request.validatedBody.profileImage !== trainer.profileImage;
  if (imageChanged && request.validatedBody.profileImage.startsWith('/api/media/')) {
    return response.status(400).json({ status: 'error', message: 'Managed images must be replaced through the image upload endpoint.' });
  }
  const oldImageId = imageChanged ? trainer.profileImageFile : null;
  trainer.set(request.validatedBody);
  if (oldImageId) trainer.profileImageFile = null;
  if (!await saveDocument(trainer, response)) return;
  if (oldImageId) await cleanupUnreferencedImages([oldImageId]);
  await recordAdminActivity(request, {
    action: 'trainer.update', targetResource: 'trainer', targetResourceId: trainer._id,
    metadata: { changedFields },
  });
  response.json({ item: serialize(trainer) });
}

export async function setTrainerStatus(request, response) {
  const trainer = await Trainer.findById(request.params.id);
  if (!trainer) return sendNotFound(response, 'Trainer');
  const previousStatus = trainer.isActive;
  trainer.isActive = request.validatedBody.isActive;
  await trainer.save();
  await recordAdminActivity(request, {
    action: trainer.isActive ? 'trainer.activate' : 'trainer.deactivate',
    targetResource: 'trainer', targetResourceId: trainer._id,
    metadata: { from: previousStatus, to: trainer.isActive },
  });
  response.json({ item: serialize(trainer) });
}

export async function deleteTrainer(request, response) {
  const trainer = await Trainer.findById(request.params.id);
  if (!trainer) return sendNotFound(response, 'Trainer');
  const oldImageId = trainer.profileImageFile;
  await trainer.deleteOne();
  if (oldImageId) await cleanupUnreferencedImages([oldImageId]);
  await recordAdminActivity(request, {
    action: 'trainer.delete', targetResource: 'trainer', targetResourceId: trainer._id,
    metadata: { name: trainer.name },
  });
  response.status(204).end();
}

export async function listGalleryImages(request, response) {
  await sendPage(response, GalleryImage, buildActiveFilter(request.listFilters), request.pagination,
    { sort: { displayOrder: 1, createdAt: -1 } });
}

export async function createGalleryImage(request, response) {
  const image = await createDocument(GalleryImage, request.validatedBody, response);
  if (!image) return;
  await recordAdminActivity(request, {
    action: 'galleryImage.create', targetResource: 'galleryImage', targetResourceId: image._id,
    metadata: { changedFields: Object.keys(request.validatedBody) },
  });
  response.status(201).json({ item: serialize(image) });
}

export async function updateGalleryImage(request, response) {
  const image = await GalleryImage.findById(request.params.id);
  if (!image) return sendNotFound(response, 'Gallery image');
  const changedFields = Object.keys(request.validatedBody);
  const imageChanged = Object.hasOwn(request.validatedBody, 'imageUrl')
    && request.validatedBody.imageUrl !== image.imageUrl;
  if (imageChanged && request.validatedBody.imageUrl.startsWith('/api/media/')) {
    return response.status(400).json({ status: 'error', message: 'Managed images must be replaced through the image upload endpoint.' });
  }
  const oldImageId = imageChanged ? image.imageFile : null;
  image.set(request.validatedBody);
  if (oldImageId) image.imageFile = null;
  if (!await saveDocument(image, response)) return;
  if (oldImageId) await cleanupUnreferencedImages([oldImageId]);
  await recordAdminActivity(request, {
    action: 'galleryImage.update', targetResource: 'galleryImage', targetResourceId: image._id,
    metadata: { changedFields },
  });
  response.json({ item: serialize(image) });
}

export async function setGalleryImageStatus(request, response) {
  const image = await GalleryImage.findById(request.params.id);
  if (!image) return sendNotFound(response, 'Gallery image');
  const previousStatus = image.isActive;
  image.isActive = request.validatedBody.isActive;
  await image.save();
  await recordAdminActivity(request, {
    action: image.isActive ? 'galleryImage.activate' : 'galleryImage.deactivate',
    targetResource: 'galleryImage', targetResourceId: image._id,
    metadata: { from: previousStatus, to: image.isActive },
  });
  response.json({ item: serialize(image) });
}

export async function deleteGalleryImage(request, response) {
  const image = await GalleryImage.findById(request.params.id);
  if (!image) return sendNotFound(response, 'Gallery image');
  const oldImageId = image.imageFile;
  await image.deleteOne();
  if (oldImageId) await cleanupUnreferencedImages([oldImageId]);
  await recordAdminActivity(request, {
    action: 'galleryImage.delete', targetResource: 'galleryImage', targetResourceId: image._id,
    metadata: { title: image.title },
  });
  response.status(204).end();
}

export async function listEnquiries(request, response) {
  const filter = request.listFilters.status ? { status: request.listFilters.status } : {};
  if (request.listFilters.search) {
    const search = new RegExp(escapeSearch(request.listFilters.search), 'i');
    filter.$or = [
      { customerName: search },
      { phoneNumber: search },
      { email: search },
      { completeAddress: search },
      { message: search },
    ];
  }
  await sendPage(response, Enquiry, filter, request.pagination, {
    sort: { createdAt: -1 },
    populate: { path: 'selectedMembershipPlan', select: 'name durationMonths price' },
  });
}

export async function getEnquiryDetails(request, response) {
  const enquiry = await Enquiry.findById(request.params.id)
    .populate({ path: 'selectedMembershipPlan', select: 'name durationMonths price' });
  if (!enquiry) return sendNotFound(response, 'Enquiry');
  response.json({ item: serialize(enquiry) });
}

export async function updateEnquiryStatus(request, response) {
  const enquiry = await Enquiry.findById(request.params.id);
  if (!enquiry) return sendNotFound(response, 'Enquiry');
  const previousStatus = enquiry.status;
  enquiry.status = request.validatedBody.status;
  await enquiry.save();
  await recordAdminActivity(request, {
    action: 'enquiry.status_change', targetResource: 'enquiry', targetResourceId: enquiry._id,
    metadata: { from: previousStatus, to: enquiry.status },
  });
  response.json({ item: serialize(enquiry) });
}

export async function deleteEnquiry(request, response) {
  const enquiry = await Enquiry.findById(request.params.id);
  if (!enquiry) return sendNotFound(response, 'Enquiry');
  await enquiry.deleteOne();
  await recordAdminActivity(request, {
    action: 'enquiry.delete', targetResource: 'enquiry', targetResourceId: enquiry._id,
    metadata: { status: enquiry.status },
  });
  response.status(204).end();
}

export async function listContactMessages(request, response) {
  const filter = request.listFilters.isRead === undefined
    ? {}
    : { isRead: request.listFilters.isRead === 'true' };
  if (request.listFilters.search) {
    const search = new RegExp(escapeSearch(request.listFilters.search), 'i');
    filter.$or = [
      { name: search },
      { email: search },
      { phone: search },
      { subject: search },
      { message: search },
    ];
  }
  await sendPage(response, ContactMessage, filter, request.pagination, { sort: { createdAt: -1 } });
}

function escapeSearch(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function setContactMessageReadStatus(request, response) {
  const message = await ContactMessage.findById(request.params.id);
  if (!message) return sendNotFound(response, 'Contact message');
  const previousStatus = message.isRead;
  message.isRead = request.validatedBody.isRead;
  await message.save();
  await recordAdminActivity(request, {
    action: message.isRead ? 'contactMessage.read' : 'contactMessage.unread',
    targetResource: 'contactMessage', targetResourceId: message._id,
    metadata: { from: previousStatus, to: message.isRead },
  });
  response.json({ item: serialize(message) });
}

export async function deleteContactMessage(request, response) {
  const message = await ContactMessage.findById(request.params.id);
  if (!message) return sendNotFound(response, 'Contact message');
  await message.deleteOne();
  await recordAdminActivity(request, {
    action: 'contactMessage.delete', targetResource: 'contactMessage', targetResourceId: message._id,
    metadata: { isRead: message.isRead },
  });
  response.status(204).end();
}

export async function listAuditLogs(request, response) {
  const { adminUser, action, targetResource, from, to } = request.listFilters;
  const filter = {};
  if (adminUser) filter.adminUser = new mongoose.Types.ObjectId(adminUser);
  if (action) filter.action = action;
  if (targetResource) filter.targetResource = targetResource;
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);
  }
  await sendPage(response, AdminAuditLog, filter, request.pagination, {
    sort: { createdAt: -1 },
    populate: { path: 'adminUser', select: 'fullName email' },
    transform: serializeAudit,
  });
}
