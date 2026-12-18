import { Router } from 'express';
import { listAuditLogs } from '../../controllers/adminController.js';
import { validatePagination } from '../../validators/contentValidators.js';

const router = Router();
router.get('/', validatePagination(['adminUser', 'action', 'targetResource', 'from', 'to']), listAuditLogs);

export default router;
