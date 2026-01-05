import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { getContactSnapshot, getConversationHistory } from '../services/orchestrator.service';
import {
  getConversationById,
} from '../services/conversation.service';
import { validateHistory, validateSearch } from '../validators';

const router = Router();

router.get(
  '/contacts/:phoneNumber',
  authMiddleware,
  async (req, res, next) => {
    try {
      const { phoneNumber } = req.params;

      const result = await getContactSnapshot(phoneNumber);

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
  '/history/:conversationId',
  authMiddleware,
  validateHistory,
  async (req, res, next) => {
    try {
      const { tenantId } = req.operator!;
      const { conversationId } = req.params;
      const { limit, before } = req.query;

      const conversation = await getConversationById(parseInt(conversationId), tenantId);

      const result = await getConversationHistory({
        conversationId: conversation.external_conversation_id,
        limit: limit ? parseInt(limit as string) : undefined,
        before: before ? new Date(before as string) : undefined,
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
  '/search',
  authMiddleware,
  validateSearch,
  async (req, res, next) => {
    try {
      const { tenantId } = req.operator!;
      const { phone } = req.query;

      const result = await require('../services/conversation.service').listConversations(
        tenantId,
        { phone: phone as string },
        { field: 'last_message_at', order: 'desc' },
        { page: 1, limit: 1 }
      );

      res.json({
        success: true,
        data: result.conversations[0] || null,
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
