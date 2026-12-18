import { Router } from 'express';
import { replaceGalleryImage, uploadGalleryImage } from '../../controllers/imageController.js';
import { imageUploadLimiter, receiveSingleImage } from '../../middleware/imageUpload.js';
import {
  createGalleryImage,
  deleteGalleryImage,
  listGalleryImages,
  setGalleryImageStatus,
  updateGalleryImage,
} from '../../controllers/adminController.js';
import {
  validateCreateGalleryImage,
  validateObjectIdParam,
  validatePagination,
  validateStatus,
  validateUpdateGalleryImage,
} from '../../validators/contentValidators.js';

const router = Router();
router.post('/upload', imageUploadLimiter, receiveSingleImage, uploadGalleryImage);
router.get('/', validatePagination(['isActive']), listGalleryImages);
router.post('/', validateCreateGalleryImage, createGalleryImage);
router.patch('/:id', validateObjectIdParam, validateUpdateGalleryImage, updateGalleryImage);
router.patch('/:id/status', validateObjectIdParam, validateStatus, setGalleryImageStatus);
router.put('/:id/image', validateObjectIdParam, imageUploadLimiter, receiveSingleImage, replaceGalleryImage);
router.delete('/:id', validateObjectIdParam, deleteGalleryImage);

export default router;
