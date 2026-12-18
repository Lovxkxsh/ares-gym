import { Router } from 'express';
import { csrfToken, logout } from '../services/authService.js';

const router = Router();
router.get('/csrf', csrfToken);
router.post('/logout', logout);

export default router;
