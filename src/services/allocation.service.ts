import prisma from '../db/client';
import { AllocationRequest } from '../types';
import { calculatePriorityScore, normalizePriorityScores } from '../utils/priority';
import { getTenantConfig } from './tenant-config.service';
import { AppError, AllocationError, ConflictError } from '../utils/errors';

export async function allocateNextConversation(request: AllocationRequest) {
  const { tenantId, operatorId, inboxIds } = request;

  if (inboxIds.length === 0) {
    throw new AppError(400, 'NO_INBOXES', 'Operator is not subscribed to any inboxes');
  }

  const result = await prisma.$transaction(async (tx) => {
    const config = await getTenantConfig(tenantId);

    const candidates = await tx.conversationRef.findMany({
      where: {
        tenant_id: tenantId,
        inbox_id: { in: inboxIds },
        state: 'QUEUED',
      },
      take: 100,
      include: {
        inbox: {
          select: {
            display_name: true,
            phone_number: true,
          },
        },
      },
    });

    if (candidates.length === 0) {
      return null;
    }

    const scored = candidates.map((conv) => ({
      ...conv,
      priority_score: calculatePriorityScore({
        messageCount: conv.message_count,
        lastMessageAt: conv.last_message_at,
        alpha: config.priority_alpha,
        beta: config.priority_beta,
        maxMessageCount: config.max_message_count,
        maxDelayMinutes: config.max_delay_minutes,
      }),
    }));

    scored.sort((a, b) => {
      if (b.priority_score !== a.priority_score) {
        return b.priority_score - a.priority_score;
      }
      return b.last_message_at.getTime() - a.last_message_at.getTime();
    });

    const selected = scored[0];

    const updated = await tx.conversationRef.updateMany({
      where: {
        id: selected.id,
        state: 'QUEUED',
      },
      data: {
        state: 'ALLOCATED',
        assigned_operator_id: operatorId,
        priority_score: selected.priority_score,
      },
    });

    if (updated.count === 0) {
      return null;
    }

    const allocatedConversation = await tx.conversationRef.findUnique({
      where: { id: selected.id },
      include: {
        inbox: {
          select: {
            id: true,
            display_name: true,
            phone_number: true,
          },
        },
        labels: {
          include: {
            label: {
              select: {
                id: true,
                name: true,
                color: true,
              },
            },
          },
        },
      },
    });

    return allocatedConversation;
  });

  return result;
}

export async function claimConversation(
  conversationId: number,
  operatorId: number,
  tenantId: string
) {
  const result = await prisma.$transaction(async (tx) => {
    const conversation = await tx.conversationRef.findUnique({
      where: { id: conversationId },
    });

    if (!conversation) {
      throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found');
    }

    if (conversation.tenant_id !== tenantId) {
      throw new AppError(403, 'INVALID_TENANT', 'Conversation does not belong to this tenant');
    }

    if (conversation.state !== 'QUEUED') {
      throw new AppError(
        409,
        'INVALID_STATE',
        `Conversation is not in QUEUED state. Current state: ${conversation.state}`
      );
    }

    const operatorInbox = await tx.operatorInboxSubscription.findFirst({
      where: {
        operator_id: operatorId,
        inbox_id: conversation.inbox_id,
      },
    });

    if (!operatorInbox) {
      throw new AppError(
        403,
        'NOT_SUBSCRIBED',
        'Operator is not subscribed to this inbox'
      );
    }

    const updated = await tx.conversationRef.updateMany({
      where: {
        id: conversationId,
        state: 'QUEUED',
        assigned_operator_id: null,
      },
      data: {
        state: 'ALLOCATED',
        assigned_operator_id: operatorId,
      },
    });

    if (updated.count === 0) {
      throw new ConflictError('Conversation was already claimed by another operator');
    }

    const claimedConversation = await tx.conversationRef.findUnique({
      where: { id: conversationId },
      include: {
        inbox: {
          select: {
            id: true,
            display_name: true,
            phone_number: true,
          },
        },
        labels: {
          include: {
            label: {
              select: {
                id: true,
                name: true,
                color: true,
              },
            },
          },
        },
      },
    });

    return claimedConversation;
  });

  return result;
}
