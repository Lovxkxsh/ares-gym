import { Router } from 'express';
import {
  deleteEnquiry,
  getEnquiryDetails,
  listEnquiries,
  updateEnquiryStatus,
} from '../../controllers/adminController.js';
import {
  validateEnquiryStatus,
  validateObjectIdParam,
  validatePagination,
} from '../../validators/contentValidators.js';

const router = Router();
router.get('/', validatePagination(['status', 'search']), listEnquiries);
router.get('/:id', validateObjectIdParam, getEnquiryDetails);
router.patch('/:id/status', validateObjectIdParam, validateEnquiryStatus, updateEnquiryStatus);
router.delete('/:id', validateObjectIdParam, deleteEnquiry);

export default router;
