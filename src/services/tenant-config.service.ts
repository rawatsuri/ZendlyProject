import prisma from '../db/client';
import { AppError } from '../utils/errors';

export async function getTenantConfig(tenantId: string) {
  let config = await prisma.tenantConfig.findUnique({
    where: { tenant_id: tenantId },
  });

  if (!config) {
    config = await prisma.tenantConfig.create({
      data: {
        tenant_id: tenantId,
        priority_alpha: parseFloat(process.env.DEFAULT_PRIORITY_ALPHA || '0.5'),
        priority_beta: parseFloat(process.env.DEFAULT_PRIORITY_BETA || '0.5'),
        grace_period_minutes: parseInt(process.env.DEFAULT_GRACE_PERIOD_MINUTES || '10'),
        max_message_count: parseInt(process.env.MAX_MESSAGE_COUNT || '50'),
        max_delay_minutes: parseInt(process.env.MAX_DELAY_MINUTES || '1440'),
      },
    });
  }

  return config;
}

export async function updateTenantConfig(
  tenantId: string,
  updates: {
    priority_alpha?: number;
    priority_beta?: number;
    grace_period_minutes?: number;
  }
) {
  const existing = await getTenantConfig(tenantId);

  const data: any = {};

  if (updates.priority_alpha !== undefined) {
    data.priority_alpha = updates.priority_alpha;
  }
  if (updates.priority_beta !== undefined) {
    data.priority_beta = updates.priority_beta;
  }
  if (updates.grace_period_minutes !== undefined) {
    data.grace_period_minutes = updates.grace_period_minutes;
  }

  const updated = await prisma.tenantConfig.update({
    where: { tenant_id: tenantId },
    data,
  });

  return updated;
}
