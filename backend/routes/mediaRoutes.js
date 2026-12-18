import { Router } from 'express';
import { servePublicImage } from '../controllers/imageController.js';
import { isStoredImageFilename } from '../services/imageStorageService.js';

const router = Router();
router.get('/:filename', (request, response, next) => {
  if (!isStoredImageFilename(request.params.filename)) {
    response.status(404).json({ status: 'error', message: 'Image was not found.' });
    return;
  }
  next();
}, servePublicImage);

export default router;
