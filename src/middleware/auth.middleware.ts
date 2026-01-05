import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AppError, UnauthorizedError, ForbiddenError } from '../utils/errors';

declare global {
  namespace Express {
    interface Request {
      operator?: {
        id: number;
        tenantId: string;
        role: string;
      };
      idempotencyKey?: string;
    }
  }
}

export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  try {
    if (process.env.BYPASS_AUTH === 'true') {
      req.operator = {
        id: parseInt(process.env.DEFAULT_OPERATOR_ID || '1'),
        tenantId: process.env.DEFAULT_TENANT_ID || 'tenant-001',
        role: process.env.DEFAULT_ROLE || 'ADMIN',
      };
      return next();
    }

    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('Missing or invalid authorization header');
    }

    const token = authHeader.substring(7);
    const secret = process.env.JWT_SECRET;

    if (!secret) {
      throw new AppError(500, 'CONFIG_ERROR', 'JWT_SECRET not configured');
    }

    const decoded = jwt.verify(token, secret) as {
      operatorId: number;
      tenantId: string;
      role: string;
    };

    req.operator = {
      id: decoded.operatorId,
      tenantId: decoded.tenantId,
      role: decoded.role,
    };

    next();
  } catch (error: any) {
    if (error instanceof jwt.JsonWebTokenError) {
      next(new UnauthorizedError('Invalid token'));
    } else if (error instanceof jwt.TokenExpiredError) {
      next(new UnauthorizedError('Token expired'));
    } else {
      next(error);
    }
  }
}

export function extractTenantId(req: Request, res: Response, next: NextFunction) {
  const tenantId = req.headers['x-tenant-id'] as string;

  if (!tenantId) {
    return next(new AppError(400, 'MISSING_TENANT_ID', 'X-Tenant-ID header is required'));
  }

  if (req.operator && req.operator.tenantId !== tenantId) {
    return next(new ForbiddenError('Tenant ID mismatch'));
  }

  req.tenantId = tenantId;
  next();
}
