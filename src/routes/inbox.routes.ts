import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import {
  listOperatorInboxes,
  listAllInboxes,
  subscribeOperatorToInbox,
  unsubscribeOperatorFromInbox,
} from '../services/inbox.service';
import { checkPermission } from '../middleware/rbac.middleware';

const router = Router();

router.get(
  '/',
  authMiddleware,
  async (req, res, next) => {
    try {
      const { operatorId, tenantId } = req.operator!;

      const inboxes = await listOperatorInboxes(operatorId, tenantId);

      res.json({
        success: true,
        data: inboxes,
      });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/all',
  authMiddleware,
  checkPermission('MANAGER'),
  async (req, res, next) => {
    try {
      const { tenantId } = req.operator!;

      const inboxes = await listAllInboxes(tenantId);

      res.json({
        success: true,
        data: inboxes,
      });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/subscribe',
  authMiddleware,
  checkPermission('MANAGER'),
  async (req, res, next) => {
    try {
      const { operatorId, tenantId } = req.operator!;
      const { inboxId } = req.body;

      const result = await subscribeOperatorToInbox(operatorId, inboxId, tenantId);

      res.status(201).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  '/:inboxId/unsubscribe',
  authMiddleware,
  checkPermission('MANAGER'),
  async (req, res, next) => {
    try {
      const { operatorId, tenantId } = req.operator!;
      const { inboxId } = req.params;

      const result = await unsubscribeOperatorFromInbox(
        operatorId,
        parseInt(inboxId),
        tenantId
      );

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
