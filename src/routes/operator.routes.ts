import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { updateOperatorStatus, getOperatorStatus, getOperatorInboxSubscriptions } from '../services/operator.service';
import { checkPermission, checkOwnerOrManager } from '../middleware/rbac.middleware';
import { validateStatusUpdate } from '../validators';

const router = Router();

router.put(
  '/status',
  authMiddleware,
  validateStatusUpdate,
  async (req, res, next) => {
    try {
      const { operatorId, tenantId } = req.operator!;
      const { status } = req.body;

      const result = await updateOperatorStatus({
        operatorId,
        status,
        tenantId,
      });

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/status',
  authMiddleware,
  async (req, res, next) => {
    try {
      const { operatorId, tenantId } = req.operator!;

      const result = await getOperatorStatus(operatorId, tenantId);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/subscriptions',
  authMiddleware,
  async (req, res, next) => {
    try {
      const { operatorId, tenantId } = req.operator!;

      const result = await getOperatorInboxSubscriptions(operatorId, tenantId);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
