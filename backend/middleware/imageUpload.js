import multer from 'multer';
import { rateLimit } from 'express-rate-limit';

export const imageUploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { status: 'error', message: 'Upload limit reached. Try again later.' },
});

const parser = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 10, parts: 12, fieldSize: 4096 },
});

export function receiveSingleImage(request, response, next) {
  parser.single('image')(request, response, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      const statusCode = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      response.status(statusCode).json({ status: 'error', message: statusCode === 413
        ? 'Image must be no larger than 5 MB.' : 'Upload one image file using the "image" field.' });
      return;
    }
    next(error);
  });
}
