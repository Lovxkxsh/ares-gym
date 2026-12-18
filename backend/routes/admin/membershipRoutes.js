import { Router } from 'express';
import {
  createMembershipPlan,
  deleteMembershipPlan,
  listMembershipPlans,
  setMembershipPlanStatus,
  updateMembershipPlan,
} from '../../controllers/adminController.js';
import {
  validateCreatePlan,
  validateObjectIdParam,
  validatePagination,
  validateStatus,
  validateUpdatePlan,
} from '../../validators/contentValidators.js';

const router = Router();
router.get('/', validatePagination(['isActive']), listMembershipPlans);
router.post('/', validateCreatePlan, createMembershipPlan);
router.patch('/:id', validateObjectIdParam, validateUpdatePlan, updateMembershipPlan);
router.patch('/:id/status', validateObjectIdParam, validateStatus, setMembershipPlanStatus);
router.delete('/:id', validateObjectIdParam, deleteMembershipPlan);

export default router;
