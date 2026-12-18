import mongoose from 'mongoose';
import { emailPattern, validateImageLocation, validatePhoneNumber } from '../models/schemaHelpers.js';

const planFields = ['name', 'durationMonths', 'price', 'description', 'features', 'displayOrder'];
const trainerFields = ['name', 'designation', 'biography', 'profileImage', 'achievements', 'trainingServices', 'displayOrder'];
const galleryFields = ['imageUrl', 'category', 'title', 'displayOrder'];

function isObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
    && [Object.prototype, null].includes(Object.getPrototypeOf(value));
}

function hasOnlyKeys(value, keys) {
  return isObject(value) && Object.keys(value).every((key) => keys.includes(key));
}

function validText(value, { min = 1, max = 1000 } = {}) {
  return typeof value === 'string' && value.trim().length >= min && value.trim().length <= max
    && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value);
}

function validInteger(value, { min = 0, max = 100000 } = {}) {
  return Number.isInteger(value) && value >= min && value <= max;
}

function validStringArray(value, { maxItems = 50, maxLength = 300 } = {}) {
  return value === undefined || (Array.isArray(value) && value.length <= maxItems
    && value.every((item) => validText(item, { min: 1, max: maxLength })));
}

function sendInvalid(response, message = 'Invalid request data.') {
  response.status(400).json({ status: 'error', message });
}

function validateFields(request, response, next, {
  allowedFields,
  requiredFields = [],
  validate,
  message,
}) {
  const body = request.body;
  const valid = hasOnlyKeys(body, allowedFields)
    && requiredFields.every((field) => Object.hasOwn(body, field))
    && Object.keys(body).length > 0
    && validate(body);
  if (!valid) {
    sendInvalid(response, message);
    return;
  }
  request.validatedBody = Object.fromEntries(Object.entries(body).map(([key, value]) => (
    [key, typeof value === 'string' ? value.trim() : value]
  )));
  next();
}

function validatePlan(body, { partial = false } = {}) {
  return (!Object.hasOwn(body, 'name') || validText(body.name, { min: 2, max: 100 }))
    && (!Object.hasOwn(body, 'durationMonths') || validInteger(body.durationMonths, { min: 1, max: 120 }))
    && (!Object.hasOwn(body, 'price') || validInteger(body.price, { min: 0, max: 100000000 }))
    && (!Object.hasOwn(body, 'description') || validText(body.description, { max: 1000 }))
    && (!Object.hasOwn(body, 'features') || validStringArray(body.features, { maxLength: 300 }))
    && (!Object.hasOwn(body, 'displayOrder') || validInteger(body.displayOrder))
    && (!Object.hasOwn(body, 'isActive') || (!partial && typeof body.isActive === 'boolean'));
}

export function validateCreatePlan(request, response, next) {
  validateFields(request, response, next, {
    allowedFields: [...planFields, 'isActive'],
    requiredFields: ['name', 'durationMonths', 'price', 'description'],
    validate: (body) => validatePlan(body),
    message: 'Provide valid membership plan fields.',
  });
}

export function validateUpdatePlan(request, response, next) {
  validateFields(request, response, next, {
    allowedFields: planFields,
    validate: (body) => validatePlan(body, { partial: true }),
    message: 'Provide valid membership plan fields to update.',
  });
}

export function validateStatus(request, response, next) {
  validateFields(request, response, next, {
    allowedFields: ['isActive'],
    requiredFields: ['isActive'],
    validate: (body) => typeof body.isActive === 'boolean',
    message: 'isActive must be a boolean.',
  });
}

function validateTrainer(body, { partial = false } = {}) {
  return (!Object.hasOwn(body, 'name') || validText(body.name, { min: 2, max: 120 }))
    && (!Object.hasOwn(body, 'designation') || validText(body.designation, { max: 120 }))
    && (!Object.hasOwn(body, 'biography') || validText(body.biography, { max: 5000 }))
    && (!Object.hasOwn(body, 'profileImage') || (validText(body.profileImage, { max: 2048 }) && validateImageLocation(body.profileImage)))
    && (!Object.hasOwn(body, 'achievements') || validStringArray(body.achievements, { maxLength: 300 }))
    && (!Object.hasOwn(body, 'trainingServices') || validStringArray(body.trainingServices, { maxLength: 200 }))
    && (!Object.hasOwn(body, 'displayOrder') || validInteger(body.displayOrder))
    && (!Object.hasOwn(body, 'isActive') || (!partial && typeof body.isActive === 'boolean'));
}

export function validateCreateTrainer(request, response, next) {
  if (typeof request.body?.profileImage === 'string' && request.body.profileImage.startsWith('/api/media/')) {
    sendInvalid(response, 'Managed images must be set through the image upload endpoint.');
    return;
  }
  validateFields(request, response, next, {
    allowedFields: [...trainerFields, 'isActive'],
    requiredFields: ['name', 'designation', 'biography', 'profileImage'],
    validate: (body) => validateTrainer(body),
    message: 'Provide valid trainer fields.',
  });
}

export function validateUpdateTrainer(request, response, next) {
  validateFields(request, response, next, {
    allowedFields: trainerFields,
    validate: (body) => validateTrainer(body, { partial: true }),
    message: 'Provide valid trainer fields to update.',
  });
}

function validateGallery(body) {
  return (!Object.hasOwn(body, 'imageUrl') || (validText(body.imageUrl, { max: 2048 }) && validateImageLocation(body.imageUrl)))
    && (!Object.hasOwn(body, 'category') || validText(body.category, { min: 2, max: 80 }))
    && (!Object.hasOwn(body, 'title') || validText(body.title, { max: 160 }))
    && (!Object.hasOwn(body, 'displayOrder') || validInteger(body.displayOrder))
    && (!Object.hasOwn(body, 'isActive') || typeof body.isActive === 'boolean');
}

export function validateCreateGalleryImage(request, response, next) {
  if (typeof request.body?.imageUrl === 'string' && request.body.imageUrl.startsWith('/api/media/')) {
    sendInvalid(response, 'Managed images must be set through the image upload endpoint.');
    return;
  }
  validateFields(request, response, next, {
    allowedFields: [...galleryFields, 'isActive'],
    requiredFields: ['imageUrl', 'category', 'title'],
    validate: validateGallery,
    message: 'Provide valid gallery image fields.',
  });
}

export function validateUpdateGalleryImage(request, response, next) {
  validateFields(request, response, next, {
    allowedFields: galleryFields,
    validate: validateGallery,
    message: 'Provide valid gallery image fields to update.',
  });
}

export function validateEnquiryStatus(request, response, next) {
  validateFields(request, response, next, {
    allowedFields: ['status'],
    requiredFields: ['status'],
    validate: (body) => ['new', 'contacted', 'converted', 'closed'].includes(body.status),
    message: 'Provide a valid enquiry status.',
  });
}

export function validateReadStatus(request, response, next) {
  validateFields(request, response, next, {
    allowedFields: ['isRead'],
    requiredFields: ['isRead'],
    validate: (body) => typeof body.isRead === 'boolean',
    message: 'isRead must be a boolean.',
  });
}

export function validatePublicEnquiry(request, response, next) {
  const body = request.body;
  const idempotencyKey = request.get('idempotency-key');
  const idempotencyKeyValid = idempotencyKey === undefined
    || (typeof idempotencyKey === 'string'
      && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey));
  const emailValid = body?.email === undefined || (typeof body.email === 'string' && body.email.trim() === '')
    || (typeof body.email === 'string' && body.email.length <= 254 && emailPattern.test(body.email.trim()));
  const planValid = typeof body?.selectedMembershipPlan === 'string'
    && mongoose.isValidObjectId(body.selectedMembershipPlan);
  const planReferenceValid = body?.selectedMembershipPlan === undefined || body.selectedMembershipPlan === '' || planValid;
  const planNameValid = body?.selectedPlanName === undefined
    || validText(body.selectedPlanName, { min: 2, max: 120 });
  const hasPlan = planValid || (typeof body?.selectedPlanName === 'string'
    && validText(body.selectedPlanName, { min: 2, max: 120 }));
  const messageValid = body?.message === undefined || (typeof body.message === 'string' && body.message.trim() === '')
    || validText(body.message, { max: 5000 });
  const valid = hasOnlyKeys(body, [
    'customerName', 'phoneNumber', 'email', 'completeAddress', 'selectedMembershipPlan', 'selectedPlanName', 'message',
  ])
    && validText(body.customerName, { min: 2, max: 120 })
    && typeof body.phoneNumber === 'string' && validatePhoneNumber(body.phoneNumber.trim())
    && emailValid && planReferenceValid && planNameValid && hasPlan
    && validText(body.completeAddress, { min: 5, max: 500 })
    && messageValid && idempotencyKeyValid;
  if (!valid) {
    sendInvalid(response, 'Provide valid enquiry details.');
    return;
  }

  request.validatedBody = {
    customerName: body.customerName.trim(),
    phoneNumber: body.phoneNumber.trim(),
    completeAddress: body.completeAddress.trim(),
    message: typeof body.message === 'string' ? body.message.trim() : '',
    ...(body.email?.trim() ? { email: body.email.trim().toLowerCase() } : {}),
    ...(planValid ? { selectedMembershipPlan: body.selectedMembershipPlan } : {}),
    ...(body.selectedPlanName ? { selectedPlanName: body.selectedPlanName.trim() } : {}),
    ...(idempotencyKey ? { idempotencyKey } : {}),
  };
  next();
}

export function validatePublicContactMessage(request, response, next) {
  const body = request.body;
  const phoneValid = body?.phone === undefined || body.phone === ''
    || (typeof body.phone === 'string' && validatePhoneNumber(body.phone.trim()));
  const valid = hasOnlyKeys(body, ['name', 'email', 'phone', 'subject', 'message'])
    && validText(body.name, { min: 2, max: 120 })
    && typeof body.email === 'string' && body.email.length <= 254 && emailPattern.test(body.email.trim())
    && phoneValid
    && validText(body.subject, { min: 2, max: 200 })
    && validText(body.message, { max: 5000 });
  if (!valid) {
    sendInvalid(response, 'Provide valid contact message details.');
    return;
  }

  request.validatedBody = {
    name: body.name.trim(),
    email: body.email.trim().toLowerCase(),
    subject: body.subject.trim(),
    message: body.message.trim(),
    ...(body.phone ? { phone: body.phone.trim() } : {}),
  };
  next();
}

export function validateObjectIdParam(request, response, next) {
  if (!mongoose.isValidObjectId(request.params.id)) {
    response.status(400).json({ status: 'error', message: 'Invalid resource identifier.' });
    return;
  }
  next();
}

export function validatePagination(allowedFilters = []) {
  const allowed = new Set(['page', 'limit', ...allowedFilters]);
  return function paginationValidator(request, response, next) {
    const query = request.query;
    if (Object.keys(query).some((key) => !allowed.has(key))) {
      response.status(400).json({ status: 'error', message: 'Unsupported query parameter.' });
      return;
    }

    const page = query.page === undefined ? 1 : Number(query.page);
    const limit = query.limit === undefined ? 50 : Number(query.limit);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
      response.status(400).json({ status: 'error', message: 'Page must be positive and limit must be between 1 and 100.' });
      return;
    }

    request.pagination = { page, limit, skip: (page - 1) * limit };
    request.listFilters = {};
    for (const key of allowedFilters) {
      if (query[key] === undefined) continue;
      const value = query[key];
      if (typeof value !== 'string' || value.length > 200) {
        response.status(400).json({ status: 'error', message: `Invalid ${key} filter.` });
        return;
      }
      if (key === 'search') {
        const normalizedSearch = value.normalize('NFKC').trim();
        if (normalizedSearch.length > 100 || /[\u0000-\u001f\u007f]/.test(normalizedSearch)) {
          response.status(400).json({ status: 'error', message: 'Search text is invalid or too long.' });
          return;
        }
        if (normalizedSearch) request.listFilters[key] = normalizedSearch;
      } else {
        request.listFilters[key] = value.trim();
      }
    }

    if (request.listFilters.isActive !== undefined && !['true', 'false'].includes(request.listFilters.isActive)) {
      response.status(400).json({ status: 'error', message: 'isActive filter must be true or false.' });
      return;
    }
    if (request.listFilters.isRead !== undefined && !['true', 'false'].includes(request.listFilters.isRead)) {
      response.status(400).json({ status: 'error', message: 'isRead filter must be true or false.' });
      return;
    }
    if (request.listFilters.status !== undefined
      && !['new', 'contacted', 'converted', 'closed'].includes(request.listFilters.status)) {
      response.status(400).json({ status: 'error', message: 'Invalid status filter.' });
      return;
    }
    if (request.listFilters.adminUser !== undefined && !mongoose.isValidObjectId(request.listFilters.adminUser)) {
      response.status(400).json({ status: 'error', message: 'Invalid admin user filter.' });
      return;
    }
    for (const field of ['from', 'to']) {
      if (request.listFilters[field] !== undefined && !Number.isFinite(Date.parse(request.listFilters[field]))) {
        response.status(400).json({ status: 'error', message: `Invalid ${field} date filter.` });
        return;
      }
    }
    if (request.listFilters.from && request.listFilters.to
      && Date.parse(request.listFilters.from) > Date.parse(request.listFilters.to)) {
      response.status(400).json({ status: 'error', message: 'Date range is invalid.' });
      return;
    }
    next();
  };
}
