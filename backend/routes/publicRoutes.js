import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  publicGalleryImages,
  publicMembershipPlans,
  publicTrainers,
  submitPublicContactMessage,
  submitPublicEnquiry,
} from '../controllers/publicController.js';
import { validatePagination, validatePublicContactMessage, validatePublicEnquiry } from '../validators/contentValidators.js';

const router = Router();
const publicSubmissionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { status: 'error', message: 'Too many submissions. Try again later.' },
});
router.get('/memberships', validatePagination(), publicMembershipPlans);
router.get('/trainers', validatePagination(), publicTrainers);
router.get('/gallery', validatePagination(), publicGalleryImages);
router.post('/enquiries', publicSubmissionLimiter, validatePublicEnquiry, submitPublicEnquiry);
router.post('/contact-messages', publicSubmissionLimiter, validatePublicContactMessage, submitPublicContactMessage);

export default router;
