import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import {
  createLabel,
  listLabels,
  getLabelById,
  updateLabel,
  deleteLabel,
} from '../services/label.service';
import { checkPermission } from '../middleware/rbac.middleware';
import {
  validateCreateLabel,
  validateUpdateLabel,
} from '../validators';

const router = Router();

router.get(
  '/inbox/:inboxId',
  authMiddleware,
  async (req, res, next) => {
    try {
      const { tenantId } = req.operator!;
      const { inboxId } = req.params;

      const labels = await listLabels(parseInt(inboxId), tenantId);

      res.json({
        success: true,
        data: labels,
      });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/',
  authMiddleware,
  validateCreateLabel,
  async (req, res, next) => {
    try {
      const { operatorId, tenantId } = req.operator!;
      const { inboxId, name, color } = req.body;

      const result = await createLabel({
        inboxId,
        name,
        color,
        operatorId,
        tenantId,
      });

      res.status(201).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/:labelId',
  authMiddleware,
  async (req, res, next) => {
    try {
      const { tenantId } = req.operator!;
      const { labelId } = req.params;

      const result = await getLabelById(parseInt(labelId), tenantId);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
);

router.put(
  '/:labelId',
  authMiddleware,
  validateUpdateLabel,
  async (req, res, next) => {
    try {
      const { tenantId } = req.operator!;
      const { labelId } = req.params;
      const { name, color } = req.body;

      const result = await updateLabel({
        labelId: parseInt(labelId),
        name,
        color,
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

router.delete(
  '/:labelId',
  authMiddleware,
  async (req, res, next) => {
    try {
      const { tenantId } = req.operator!;
      const { labelId } = req.params;

      const result = await deleteLabel(parseInt(labelId), tenantId);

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
