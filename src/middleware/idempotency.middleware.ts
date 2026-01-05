import { Request, Response, NextFunction } from 'express';
import { AppError, ConflictError } from '../utils/errors';
import { v4 as uuidv4 } from 'uuid';
import redis from 'redis';

let redisClient: ReturnType<typeof redis.createClient> | null = null;

export async function initIdempotency() {
  if (process.env.REDIS_URL) {
    try {
      redisClient = redis.createClient({
        url: process.env.REDIS_URL,
      });
      await redisClient.connect();
      console.log('Redis connected for idempotency');
    } catch (error) {
      console.error('Failed to connect to Redis for idempotency:', error);
    }
  } else {
    console.warn('REDIS_URL not configured, idempotency will be disabled');
  }
}

export function idempotencyMiddleware(req: Request, res: Response, next: NextFunction) {
  const idempotencyKey = req.headers['idempotency-key'] as string;

  if (!idempotencyKey) {
    return next();
  }

  if (typeof idempotencyKey !== 'string' || idempotencyKey.length < 8 || idempotencyKey.length > 255) {
    return next(new AppError(400, 'INVALID_IDEMPOTENCY_KEY', 'Invalid idempotency key'));
  }

  req.idempotencyKey = idempotencyKey;

  if (!redisClient) {
    return next();
  }

  const key = `idemp:${req.operator?.tenantId}:${req.operator?.id}:${idempotencyKey}`;

  redisClient.get(key).then((cached) => {
    if (cached) {
      try {
        const response = JSON.parse(cached);
        res.status(response.status).json(response.body);
        return;
      } catch (error) {
        console.error('Failed to parse cached response:', error);
      }
    }

    const originalJson = res.json.bind(res);
    const originalStatus = res.status.bind(res);

    let statusCode = 200;

    res.status = function (code: number) {
      statusCode = code;
      return originalStatus(code);
    };

    res.json = function (body: any) {
      const cacheData = {
        status: statusCode,
        body,
        timestamp: new Date().toISOString(),
      };

      redisClient!.set(key, JSON.stringify(cacheData), {
        EX: 3600,
      }).catch((err) => {
        console.error('Failed to cache idempotent response:', err);
      });

      return originalJson(body);
    };

    next();
  }).catch((error) => {
    console.error('Redis error in idempotency middleware:', error);
    next();
  });
}

export async function clearIdempotencyKey(tenantId: string, operatorId: number, key: string) {
  if (!redisClient) return;

  const redisKey = `idemp:${tenantId}:${operatorId}:${key}`;
  await redisClient.del(redisKey).catch((err) => {
    console.error('Failed to clear idempotency key:', err);
  });
}
