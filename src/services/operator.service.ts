import prisma from '../db/client';
import { OperatorStatusUpdate } from '../types';
import { getTenantConfig } from './tenant-config.service';
import { OperatorStatusType, GraceReason } from '@prisma/client';
import { AppError } from '../utils/errors';

export async function updateOperatorStatus(request: OperatorStatusUpdate) {
  const { operatorId, status, tenantId } = request;

  return await prisma.$transaction(async (tx) => {
    const operator = await tx.operator.findUnique({
      where: { id: operatorId },
    });

    if (!operator) {
      throw new AppError(404, 'OPERATOR_NOT_FOUND', 'Operator not found');
    }

    if (operator.tenant_id !== tenantId) {
      throw new AppError(403, 'INVALID_TENANT', 'Invalid tenant');
    }

    let currentStatus: OperatorStatusType | null = null;

    const existingStatus = await tx.operatorStatus.findUnique({
      where: { operator_id: operatorId },
    });

    if (existingStatus) {
      currentStatus = existingStatus.status;
    }

    if (currentStatus === status) {
      return existingStatus;
    }

    if (currentStatus === OperatorStatusType.AVAILABLE && status === OperatorStatusType.OFFLINE) {
      const config = await getTenantConfig(tenantId);

      const allocatedConversations = await tx.conversationRef.findMany({
        where: {
          assigned_operator_id: operatorId,
          state: 'ALLOCATED',
        },
      });

      if (allocatedConversations.length > 0) {
        await tx.gracePeriodAssignment.createMany({
          data: allocatedConversations.map((conv) => ({
            conversation_id: conv.id,
            operator_id: operatorId,
            expires_at: new Date(Date.now() + config.grace_period_minutes * 60 * 1000),
            reason: GraceReason.OFFLINE,
          })),
        });
      }
    } else if (currentStatus === OperatorStatusType.OFFLINE && status === OperatorStatusType.AVAILABLE) {
      const gracePeriods = await tx.gracePeriodAssignment.findMany({
        where: {
          operator_id: operatorId,
        },
      });

      if (gracePeriods.length > 0) {
        await tx.gracePeriodAssignment.deleteMany({
          where: {
            operator_id: operatorId,
          },
        });
      }
    }

    const updatedStatus = await tx.operatorStatus.upsert({
      where: { operator_id: operatorId },
      create: {
        operator_id: operatorId,
        status,
        last_status_change_at: new Date(),
      },
      update: {
        status,
        last_status_change_at: new Date(),
      },
    });

    return updatedStatus;
  });
}

export async function getOperatorStatus(operatorId: number, tenantId: string) {
  const operator = await prisma.operator.findUnique({
    where: { id: operatorId },
  });

  if (!operator || operator.tenant_id !== tenantId) {
    throw new AppError(404, 'OPERATOR_NOT_FOUND', 'Operator not found');
  }

  const status = await prisma.operatorStatus.findUnique({
    where: { operator_id: operatorId },
  });

  return status || { operator_id: operatorId, status: OperatorStatusType.OFFLINE, last_status_change_at: null };
}

export async function getOperatorInboxSubscriptions(operatorId: number, tenantId: string) {
  const operator = await prisma.operator.findUnique({
    where: { id: operatorId },
  });

  if (!operator || operator.tenant_id !== tenantId) {
    throw new AppError(404, 'OPERATOR_NOT_FOUND', 'Operator not found');
  }

  const subscriptions = await prisma.operatorInboxSubscription.findMany({
    where: {
      operator_id: operatorId,
    },
    include: {
      inbox: {
        select: {
          id: true,
          display_name: true,
          phone_number: true,
          created_at: true,
        },
      },
    },
  });

  return subscriptions;
}
