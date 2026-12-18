import { Router } from 'express';
import { uploadTrainerProfileImage } from '../../controllers/imageController.js';
import { imageUploadLimiter, receiveSingleImage } from '../../middleware/imageUpload.js';
import {
  createTrainer,
  deleteTrainer,
  listTrainers,
  setTrainerStatus,
  updateTrainer,
} from '../../controllers/adminController.js';
import {
  validateCreateTrainer,
  validateObjectIdParam,
  validatePagination,
  validateStatus,
  validateUpdateTrainer,
} from '../../validators/contentValidators.js';

const router = Router();
router.get('/', validatePagination(['isActive']), listTrainers);
router.post('/', validateCreateTrainer, createTrainer);
router.patch('/:id', validateObjectIdParam, validateUpdateTrainer, updateTrainer);
router.patch('/:id/status', validateObjectIdParam, validateStatus, setTrainerStatus);
router.put('/:id/profile-image', validateObjectIdParam, imageUploadLimiter, receiveSingleImage, uploadTrainerProfileImage);
router.delete('/:id', validateObjectIdParam, deleteTrainer);

export default router;
