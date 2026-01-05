import { Request, Response, NextFunction } from 'express';
import { AppError, ForbiddenError } from '../utils/errors';
import { Role } from '@prisma/client';

const roleHierarchy: Record<Role, Role[]> = {
  ADMIN: ['ADMIN', 'MANAGER', 'OPERATOR'],
  MANAGER: ['MANAGER', 'OPERATOR'],
  OPERATOR: ['OPERATOR'],
};

export function checkPermission(requiredRole: Role) {
  return (req: Request, res: Response, next: NextFunction) => {
    const operator = req.operator;

    if (!operator) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }

    const operatorRole = operator.role as Role;
    const allowedRoles = roleHierarchy[operatorRole] || [];

    if (!allowedRoles.includes(requiredRole)) {
      return next(new ForbiddenError('Insufficient permissions'));
    }

    next();
  };
}

export function checkOwnerOrManager(req: Request, res: Response, next: NextFunction) {
  const operator = req.operator;
  const resourceOperatorId = parseInt(req.params.operatorId || req.body.operatorId);

  if (!operator) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
  }

  const operatorRole = operator.role as Role;

  if (operatorRole === 'ADMIN' || operatorRole === 'MANAGER') {
    return next();
  }

  if (operatorRole === 'OPERATOR' && resourceOperatorId === operator.id) {
    return next();
  }

  return next(new ForbiddenError('Insufficient permissions'));
}
