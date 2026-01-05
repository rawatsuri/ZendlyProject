import cron from 'node-cron';
import prisma from '../db/client';
import { ConversationState } from '@prisma/client';
import { createClient } from 'redis';

let redisClient: ReturnType<typeof createClient> | null = null;

async function getRedisClient() {
  if (!redisClient && process.env.REDIS_URL) {
    redisClient = createClient({ url: process.env.REDIS_URL });
    await redisClient.connect().catch((err) => {
      console.error('Failed to connect to Redis for distributed locking:', err);
      redisClient = null;
    });
  }
  return redisClient;
}

interface DistributedLock {
  acquire: () => Promise<boolean>;
  release: () => Promise<void>;
}

async function acquireDistributedLock(
  key: string,
  ttlMs: number
): Promise<DistributedLock> {
  const client = await getRedisClient();

  if (!client) {
    return {
      acquire: async () => true,
      release: async () => {},
    };
  }

  const lockKey = `lock:${key}`;
  const lockValue = `${Date.now()}-${process.pid}`;

  return {
    acquire: async () => {
      const result = await client.set(lockKey, lockValue, {
        NX: true,
        PX: ttlMs,
      });
      return result === 'OK';
    },
    release: async () => {
      const script = `
        if redis.call("get", KEYS[1]) == ARGV[1] then
          return redis.call("del", KEYS[1])
        else
          return 0
        end
      `;
      await client.eval(script, {
        keys: [lockKey],
        arguments: [lockValue],
      });
    },
  };
}

export class GracePeriodJob {
  private job: cron.ScheduledTask | null = null;
  private readonly LOCK_KEY = 'grace-period-job';
  private readonly LOCK_TTL = 60000;

  start() {
    const interval = process.env.GRACE_PERIOD_CHECK_INTERVAL || '60000';
    const cronExpression = this.intervalToCronExpression(parseInt(interval));

    this.job = cron.schedule(cronExpression, async () => {
      await this.runWithDistributedLock();
    });

    console.log('Grace period expiration job started');
  }

  stop() {
    if (this.job) {
      this.job.stop();
      this.job = null;
      console.log('Grace period expiration job stopped');
    }
  }

  private async runWithDistributedLock() {
    const lock = await acquireDistributedLock(this.LOCK_KEY, this.LOCK_TTL);

    try {
      const acquired = await lock.acquire();

      if (!acquired) {
        console.log('Grace period job: Lock not acquired, another instance is running');
        return;
      }

      try {
        await this.checkExpiredGracePeriods();
      } catch (error) {
        console.error('Error in grace period check job:', error);
      }
    } finally {
      await lock.release();
    }
  }

  private intervalToCronExpression(intervalMs: number): string {
    if (intervalMs >= 60000) {
      const minutes = Math.floor(intervalMs / 60000);
      if (minutes === 1) return '* * * * *';
      return `*/${minutes} * * * *`;
    }
    return '* * * * * *';
  }

  private async checkExpiredGracePeriods() {
    const now = new Date();

    const expiredGracePeriods = await prisma.gracePeriodAssignment.findMany({
      where: {
        expires_at: {
          lt: now,
        },
      },
      include: {
        conversation: {
          include: {
            inbox: true,
          },
        },
      },
      orderBy: {
        expires_at: 'asc',
      },
    });

    if (expiredGracePeriods.length === 0) {
      return;
    }

    console.log(`Processing ${expiredGracePeriods.length} expired grace periods`);

    const batchSize = parseInt(process.env.GRACE_PERIOD_BATCH_SIZE || '10');
    const batches = Math.ceil(expiredGracePeriods.length / batchSize);

    for (let i = 0; i < batches; i++) {
      const start = i * batchSize;
      const batch = expiredGracePeriods.slice(start, start + batchSize);

      await Promise.all(
        batch.map(async (gracePeriod) => {
          try {
            await prisma.$transaction(async (tx) => {
              const updated = await tx.conversationRef.updateMany({
                where: {
                  id: gracePeriod.conversation_id,
                  state: ConversationState.ALLOCATED,
                  assigned_operator_id: gracePeriod.operator_id,
                },
                data: {
                  state: ConversationState.QUEUED,
                  assigned_operator_id: null,
                },
              });

              if (updated.count > 0) {
                await tx.gracePeriodAssignment.delete({
                  where: {
                    id: gracePeriod.id,
                  },
                });

                console.log(
                  `Conversation ${gracePeriod.conversation_id} returned to queue (operator ${gracePeriod.operator_id} grace period expired)`
                );
              }
            });
          } catch (error: any) {
            console.error(
              `Failed to process expired grace period for conversation ${gracePeriod.conversation_id}:`,
              error.message
            );
          }
        })
      );
    }
  }

  async runOnce() {
    await this.runWithDistributedLock();
  }
}

export const gracePeriodJob = new GracePeriodJob();
