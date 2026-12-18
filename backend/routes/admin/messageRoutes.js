import { Router } from 'express';
import {
  deleteContactMessage,
  listContactMessages,
  setContactMessageReadStatus,
} from '../../controllers/adminController.js';
import {
  validateObjectIdParam,
  validatePagination,
  validateReadStatus,
} from '../../validators/contentValidators.js';

const router = Router();
router.get('/', validatePagination(['isRead', 'search']), listContactMessages);
router.patch('/:id/read', validateObjectIdParam, validateReadStatus, setContactMessageReadStatus);
router.delete('/:id', validateObjectIdParam, deleteContactMessage);

export default router;
