import { Request, Response, NextFunction } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { ValidationError } from '../utils/errors';

export function handleValidationErrors(req: Request, res: Response, next: NextFunction) {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const formattedErrors = errors.array().map((err) => ({
      field: err.type === 'field' ? err.path : 'unknown',
      message: err.msg,
    }));

    throw new ValidationError('Validation failed', formattedErrors);
  }

  next();
}

export const validateStatusUpdate = [
  body('status').isIn(['AVAILABLE', 'OFFLINE']).withMessage('Invalid status'),
  handleValidationErrors,
];

export const validateClaimConversation = [
  param('conversationId').isInt({ min: 1 }).withMessage('Invalid conversation ID'),
  handleValidationErrors,
];

export const validateResolveConversation = [
  param('conversationId').isInt({ min: 1 }).withMessage('Invalid conversation ID'),
  handleValidationErrors,
];

export const validateReassignConversation = [
  param('conversationId').isInt({ min: 1 }).withMessage('Invalid conversation ID'),
  body('newOperatorId').isInt({ min: 1 }).withMessage('Invalid operator ID'),
  handleValidationErrors,
];

export const validateDeallocateConversation = [
  param('conversationId').isInt({ min: 1 }).withMessage('Invalid conversation ID'),
  body('reason').isIn(['OFFLINE', 'MANUAL']).withMessage('Invalid reason'),
  handleValidationErrors,
];

export const validateMoveInbox = [
  param('conversationId').isInt({ min: 1 }).withMessage('Invalid conversation ID'),
  body('targetInboxId').isInt({ min: 1 }).withMessage('Invalid inbox ID'),
  handleValidationErrors,
];

export const validateCreateLabel = [
  body('inboxId').isInt({ min: 1 }).withMessage('Invalid inbox ID'),
  body('name').trim().isLength({ min: 1, max: 100 }).withMessage('Name must be 1-100 characters'),
  body('color').optional().matches(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/).withMessage('Invalid hex color'),
  handleValidationErrors,
];

export const validateUpdateLabel = [
  param('labelId').isInt({ min: 1 }).withMessage('Invalid label ID'),
  body('name').optional().trim().isLength({ min: 1, max: 100 }).withMessage('Name must be 1-100 characters'),
  body('color').optional().matches(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/).withMessage('Invalid hex color'),
  handleValidationErrors,
];

export const validateListConversations = [
  query('page').optional().isInt({ min: 1 }).withMessage('Invalid page'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('inboxId').optional().isInt({ min: 1 }).withMessage('Invalid inbox ID'),
  query('operatorId').optional().isInt({ min: 1 }).withMessage('Invalid operator ID'),
  query('labelId').optional().isInt({ min: 1 }).withMessage('Invalid label ID'),
  query('state').optional().isIn(['QUEUED', 'ALLOCATED', 'RESOLVED']).withMessage('Invalid state'),
  query('sortBy').optional().isIn([
    'last_message_at',
    'message_count',
    'priority_score',
    'created_at',
  ]).withMessage('Invalid sort field'),
  query('sortOrder').optional().isIn(['asc', 'desc']).withMessage('Invalid sort order'),
  handleValidationErrors,
];

export const validateSearch = [
  query('phone').trim().notEmpty().withMessage('Phone number is required'),
  handleValidationErrors,
];

export const validateHistory = [
  param('conversationId').isInt({ min: 1 }).withMessage('Invalid conversation ID'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  handleValidationErrors,
];
