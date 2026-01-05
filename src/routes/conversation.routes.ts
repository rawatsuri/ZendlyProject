import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import {
  listConversations,
  getConversationById,
  resolveConversation,
  reassignConversation,
  deallocateConversation,
  moveConversationToInbox,
  attachLabel,
  detachLabel,
} from '../services/conversation.service';
import { allocateNextConversation, claimConversation } from '../services/allocation.service';
import { checkPermission } from '../middleware/rbac.middleware';
import {
  validateListConversations,
  validateClaimConversation,
  validateResolveConversation,
  validateReassignConversation,
  validateDeallocateConversation,
  validateMoveInbox,
} from '../validators';

const router = Router();

router.get(
  '/',
  authMiddleware,
  validateListConversations,
  async (req, res, next) => {
    try {
      const { tenantId } = req.operator!;
      const {
        page = '1',
        limit = '50',
        inboxId,
        state,
        operatorId,
        labelId,
        phone,
        sortBy = 'last_message_at',
        sortOrder = 'desc',
      } = req.query;

      const filters: any = {};
      if (inboxId) filters.inboxId = parseInt(inboxId as string);
      if (state) filters.state = state;
      if (operatorId) filters.operatorId = parseInt(operatorId as string);
      if (labelId) filters.labelId = parseInt(labelId as string);
      if (phone) filters.phone = phone as string;

      const result = await listConversations(
        tenantId,
        filters,
        { field: sortBy as any, order: sortOrder as any },
        { page: parseInt(page as string), limit: parseInt(limit as string) }
      );

      res.json({
        success: true,
        data: result.conversations,
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/:conversationId',
  authMiddleware,
  async (req, res, next) => {
    try {
      const { tenantId } = req.operator!;
      const { conversationId } = req.params;

      const result = await getConversationById(parseInt(conversationId), tenantId);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/allocate',
  authMiddleware,
  async (req, res, next) => {
    try {
      const { operatorId, tenantId } = req.operator!;

      const subscriptions = await require('../services/inbox.service').getOperatorInboxSubscriptions(
        operatorId,
        tenantId
      );

      const inboxIds = subscriptions.map((sub: any) => sub.inbox.id);

      const result = await allocateNextConversation({
        tenantId,
        operatorId,
        inboxIds,
      });

      if (!result) {
        return res.json({
          success: true,
          data: null,
          message: 'No conversations available for allocation',
        });
      }

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/:conversationId/claim',
  authMiddleware,
  validateClaimConversation,
  async (req, res, next) => {
    try {
      const { operatorId, tenantId } = req.operator!;
      const { conversationId } = req.params;

      const result = await claimConversation(
        parseInt(conversationId),
        operatorId,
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

router.post(
  '/:conversationId/resolve',
  authMiddleware,
  validateResolveConversation,
  async (req, res, next) => {
    try {
      const { operatorId, tenantId } = req.operator!;
      const { conversationId } = req.params;

      const result = await resolveConversation({
        conversationId: parseInt(conversationId),
        operatorId,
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

router.post(
  '/:conversationId/deallocate',
  authMiddleware,
  validateDeallocateConversation,
  async (req, res, next) => {
    try {
      const { operatorId, tenantId } = req.operator!;
      const { conversationId } = req.params;
      const { reason } = req.body;

      const result = await deallocateConversation({
        conversationId: parseInt(conversationId),
        operatorId,
        tenantId,
        reason,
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

router.post(
  '/:conversationId/reassign',
  authMiddleware,
  checkPermission('MANAGER'),
  validateReassignConversation,
  async (req, res, next) => {
    try {
      const { operatorId, tenantId } = req.operator!;
      const { conversationId } = req.params;
      const { newOperatorId } = req.body;

      const result = await reassignConversation({
        conversationId: parseInt(conversationId),
        currentOperatorId: operatorId,
        newOperatorId,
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

router.post(
  '/:conversationId/move-inbox',
  authMiddleware,
  validateMoveInbox,
  async (req, res, next) => {
    try {
      const { operatorId, tenantId } = req.operator!;
      const { conversationId } = req.params;
      const { targetInboxId } = req.body;

      const result = await moveConversationToInbox({
        conversationId: parseInt(conversationId),
        operatorId,
        targetInboxId,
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

router.post(
  '/:conversationId/labels/:labelId',
  authMiddleware,
  async (req, res, next) => {
    try {
      const { tenantId } = req.operator!;
      const { conversationId, labelId } = req.params;

      const result = await attachLabel(
        parseInt(conversationId),
        parseInt(labelId),
        tenantId
      );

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
  '/:conversationId/labels/:labelId',
  authMiddleware,
  async (req, res, next) => {
    try {
      const { tenantId } = req.operator!;
      const { conversationId, labelId } = req.params;

      const result = await detachLabel(
        parseInt(conversationId),
        parseInt(labelId),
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
