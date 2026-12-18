import ContactMessage from '../models/ContactMessage.js';
import Enquiry from '../models/Enquiry.js';
import GalleryImage from '../models/GalleryImage.js';
import MembershipPlan from '../models/MembershipPlan.js';
import Trainer from '../models/Trainer.js';

function publicRecord(document) {
  const { _id, __v, isActive, profileImageFile, imageFile, ...fields } = document;
  return { id: String(_id), ...fields };
}

async function sendPublicPage(response, Model, pagination, sort) {
  const filter = { isActive: true };
  const [documents, total] = await Promise.all([
    Model.find(filter)
      .select('-isActive -__v')
      .sort(sort)
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    Model.countDocuments(filter),
  ]);
  response.json({
    items: documents.map(publicRecord),
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      total,
      totalPages: Math.ceil(total / pagination.limit),
    },
  });
}

export async function publicMembershipPlans(request, response) {
  await sendPublicPage(response, MembershipPlan, request.pagination, { displayOrder: 1, createdAt: -1 });
}

export async function publicTrainers(request, response) {
  await sendPublicPage(response, Trainer, request.pagination, { displayOrder: 1, createdAt: -1 });
}

export async function publicGalleryImages(request, response) {
  await sendPublicPage(response, GalleryImage, request.pagination, { displayOrder: 1, createdAt: -1 });
}

export async function submitPublicEnquiry(request, response) {
  const enquiryData = { ...request.validatedBody };
  const idempotencyKey = enquiryData.idempotencyKey;
  delete enquiryData.idempotencyKey;
  if (idempotencyKey) {
    const existing = await Enquiry.findOne({ idempotencyKey }).select('_id');
    if (existing) {
      response.set('Cache-Control', 'no-store');
      response.status(200).json({ status: 'ok', id: String(existing._id), message: 'Your enquiry has been received.' });
      return;
    }
  }
  if (enquiryData.selectedMembershipPlan) {
    const activePlan = await MembershipPlan.findOne({ _id: enquiryData.selectedMembershipPlan, isActive: true }).select('name');
    if (!activePlan) {
      response.status(400).json({ status: 'error', message: 'The selected plan is unavailable.' });
      return;
    }
    enquiryData.selectedPlanName = activePlan.name;
  }

  let enquiry;
  try {
    enquiry = await Enquiry.create({ ...enquiryData, ...(idempotencyKey ? { idempotencyKey } : {}) });
  } catch (error) {
    if (idempotencyKey && error?.code === 11000) {
      const existing = await Enquiry.findOne({ idempotencyKey }).select('_id');
      if (existing) {
        response.set('Cache-Control', 'no-store');
        response.status(200).json({ status: 'ok', id: String(existing._id), message: 'Your enquiry has been received.' });
        return;
      }
    }
    throw error;
  }
  response.set('Cache-Control', 'no-store');
  response.status(201).json({ status: 'ok', id: String(enquiry._id), message: 'Your enquiry has been received.' });
}

export async function submitPublicContactMessage(request, response) {
  const contactMessage = await ContactMessage.create(request.validatedBody);
  response.set('Cache-Control', 'no-store');
  response.status(201).json({
    status: 'ok', id: String(contactMessage._id), message: 'Your message has been received.',
  });
}
