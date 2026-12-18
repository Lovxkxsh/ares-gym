import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  currentUser,
  logout,
  ownerLogin,
  setupInitialOwner,
} from '../services/authService.js';
import { authenticate, requireOwner } from '../middleware/authentication.js';
import { validateLogin, validateOwnerSetup } from '../validators/authValidators.js';

const router = Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { status: 'error', message: 'Too many authentication attempts. Try again later.' },
});
const ownerSetupLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { status: 'error', message: 'Too many setup attempts. Try again later.' },
});

router.post('/setup', ownerSetupLimiter, validateOwnerSetup, setupInitialOwner);
router.post('/login', loginLimiter, validateLogin, ownerLogin);
router.post('/logout', logout);
router.get('/me', authenticate, requireOwner, currentUser);

export default router;
