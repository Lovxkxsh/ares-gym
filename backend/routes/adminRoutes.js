import { Router } from 'express';
import { dashboard } from '../controllers/adminController.js';
import { authenticate, requireOwner } from '../middleware/authentication.js';
import auditLogRoutes from './admin/auditLogRoutes.js';
import enquiryRoutes from './admin/enquiryRoutes.js';
import galleryRoutes from './admin/galleryRoutes.js';
import membershipRoutes from './admin/membershipRoutes.js';
import messageRoutes from './admin/messageRoutes.js';
import trainerRoutes from './admin/trainerRoutes.js';

const router = Router();
router.use(authenticate, requireOwner);
router.get('/dashboard', dashboard);
router.use('/memberships', membershipRoutes);
router.use('/trainers', trainerRoutes);
router.use('/gallery', galleryRoutes);
router.use('/enquiries', enquiryRoutes);
router.use('/messages', messageRoutes);
router.use('/audit-logs', auditLogRoutes);

export default router;
