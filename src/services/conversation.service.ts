import prisma from '../db/client';
import {
  ResolveRequest,
  ReassignRequest,
  DeallocateRequest,
  MoveInboxRequest,
  ConversationFilters,
  ConversationSort,
  PaginationParams,
  TenantContext,
} from '../types';
import { AppError, StateTransitionError, ForbiddenError } from '../utils/errors';
import { ConversationState, GraceReason } from '@prisma/client';
import { notifyConversationResolved, notifyConversationReassigned } from './orchestrator.service';

export async function listConversations(
  tenantId: string,
  filters: ConversationFilters,
  sort: ConversationSort,
  pagination: PaginationParams
) {
  const { skip, take } = {
    skip: ((pagination.page || 1) - 1) * (pagination.limit || 50),
    take: Math.min(pagination.limit || 50, 100),
  };

  const where: any = {
    tenant_id: tenantId,
  };

  if (filters.inboxId) {
    where.inbox_id = filters.inboxId;
  }

  if (filters.state) {
    where.state = filters.state;
  }

  if (filters.operatorId) {
    where.assigned_operator_id = filters.operatorId;
  }

  if (filters.phone) {
    where.customer_phone_number = filters.phone;
  }

  if (filters.labelId) {
    where.labels = {
      some: {
        label_id: filters.labelId,
      },
    };
  }

  const orderBy: any = {};
  orderBy[sort.field] = sort.order;

  const [conversations, total] = await Promise.all([
    prisma.conversationRef.findMany({
      where,
      orderBy,
      skip,
      take,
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
        assignedOperator: {
          select: {
            id: true,
            role: true,
          },
        },
      },
    }),
    prisma.conversationRef.count({ where }),
  ]);

  return {
    conversations,
    pagination: {
      page: Math.floor(skip / take) + 1,
      limit: take,
      total,
      totalPages: Math.ceil(total / take),
    },
  };
}

export async function getConversationById(conversationId: number, tenantId: string) {
  const conversation = await prisma.conversationRef.findUnique({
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
      assignedOperator: {
        select: {
          id: true,
          role: true,
        },
      },
      gracePeriod: true,
    },
  });

  if (!conversation || conversation.tenant_id !== tenantId) {
    throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found');
  }

  return conversation;
}

export async function resolveConversation(request: ResolveRequest) {
  const { conversationId, operatorId, tenantId } = request;

  return await prisma.$transaction(async (tx) => {
    const conversation = await tx.conversationRef.findUnique({
      where: { id: conversationId },
    });

    if (!conversation) {
      throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found');
    }

    if (conversation.tenant_id !== tenantId) {
      throw new AppError(403, 'INVALID_TENANT', 'Invalid tenant');
    }

    if (conversation.state !== ConversationState.ALLOCATED) {
      throw new StateTransitionError(conversation.state, ConversationState.RESOLVED);
    }

    const operator = await tx.operator.findUnique({
      where: { id: operatorId },
    });

    if (conversation.assigned_operator_id !== operatorId && operator?.role !== 'MANAGER' && operator?.role !== 'ADMIN') {
      throw new ForbiddenError('Only the assigned operator or manager/admin can resolve this conversation');
    }

    const gracePeriod = await tx.gracePeriodAssignment.findUnique({
      where: { conversation_id: conversationId },
    });

    if (gracePeriod) {
      await tx.gracePeriodAssignment.delete({
        where: { id: gracePeriod.id },
      });
    }

    const resolved = await tx.conversationRef.update({
      where: { id: conversationId },
      data: {
        state: ConversationState.RESOLVED,
        resolved_at: new Date(),
      },
    });

    notifyConversationResolved(conversation.external_conversation_id);

    return resolved;
  });
}

export async function reassignConversation(request: ReassignRequest) {
  const { conversationId, currentOperatorId, newOperatorId, tenantId } = request;

  return await prisma.$transaction(async (tx) => {
    const conversation = await tx.conversationRef.findUnique({
      where: { id: conversationId },
    });

    if (!conversation) {
      throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found');
    }

    if (conversation.tenant_id !== tenantId) {
      throw new AppError(403, 'INVALID_TENANT', 'Invalid tenant');
    }

    if (conversation.state !== ConversationState.ALLOCATED) {
      throw new AppError(400, 'INVALID_STATE', 'Only allocated conversations can be reassigned');
    }

    const newOperator = await tx.operator.findUnique({
      where: { id: newOperatorId },
    });

    if (!newOperator) {
      throw new AppError(404, 'OPERATOR_NOT_FOUND', 'Target operator not found');
    }

    if (newOperator.tenant_id !== tenantId) {
      throw new AppError(403, 'INVALID_TENANT', 'Target operator belongs to different tenant');
    }

    const operatorInbox = await tx.operatorInboxSubscription.findFirst({
      where: {
        operator_id: newOperatorId,
        inbox_id: conversation.inbox_id,
      },
    });

    if (!operatorInbox) {
      throw new AppError(400, 'NOT_SUBSCRIBED', 'Target operator is not subscribed to this inbox');
    }

    const gracePeriod = await tx.gracePeriodAssignment.findUnique({
      where: { conversation_id: conversationId },
    });

    if (gracePeriod) {
      await tx.gracePeriodAssignment.delete({
        where: { id: gracePeriod.id },
      });
    }

    const previousOperatorId = conversation.assigned_operator_id;

    const updated = await tx.conversationRef.update({
      where: { id: conversationId },
      data: {
        assigned_operator_id: newOperatorId,
      },
    });

    if (previousOperatorId) {
      notifyConversationReassigned(
        conversation.external_conversation_id,
        previousOperatorId,
        newOperatorId
      );
    }

    return updated;
  });
}

export async function deallocateConversation(request: DeallocateRequest) {
  const { conversationId, operatorId, tenantId, reason } = request;

  return await prisma.$transaction(async (tx) => {
    const conversation = await tx.conversationRef.findUnique({
      where: { id: conversationId },
    });

    if (!conversation) {
      throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found');
    }

    if (conversation.tenant_id !== tenantId) {
      throw new AppError(403, 'INVALID_TENANT', 'Invalid tenant');
    }

    if (conversation.state !== ConversationState.ALLOCATED) {
      throw new AppError(400, 'INVALID_STATE', 'Only allocated conversations can be deallocated');
    }

    if (reason === GraceReason.OFFLINE) {
      const gracePeriod = await tx.gracePeriodAssignment.findUnique({
        where: { conversation_id: conversationId },
      });

      if (!gracePeriod) {
        const config = await prisma.tenantConfig.findFirst({
          where: { tenant_id: tenantId },
        });

        const graceMinutes = config?.grace_period_minutes || 10;

        await tx.gracePeriodAssignment.create({
          data: {
            conversation_id: conversationId,
            operator_id: operatorId,
            expires_at: new Date(Date.now() + graceMinutes * 60 * 1000),
            reason: GraceReason.OFFLINE,
          },
        });

        return conversation;
      }
    }

    const updated = await tx.conversationRef.update({
      where: { id: conversationId },
      data: {
        state: ConversationState.QUEUED,
        assigned_operator_id: null,
      },
    });

    return updated;
  });
}

export async function moveConversationToInbox(request: MoveInboxRequest) {
  const { conversationId, operatorId, targetInboxId, tenantId } = request;

  return await prisma.$transaction(async (tx) => {
    const [conversation, targetInbox] = await Promise.all([
      tx.conversationRef.findUnique({
        where: { id: conversationId },
      }),
      tx.inbox.findUnique({
        where: { id: targetInboxId },
      }),
    ]);

    if (!conversation) {
      throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found');
    }

    if (!targetInbox) {
      throw new AppError(404, 'INBOX_NOT_FOUND', 'Target inbox not found');
    }

    if (conversation.tenant_id !== tenantId || targetInbox.tenant_id !== tenantId) {
      throw new AppError(403, 'INVALID_TENANT', 'Invalid tenant');
    }

    if (conversation.inbox_id === targetInboxId) {
      throw new AppError(400, 'SAME_INBOX', 'Conversation is already in this inbox');
    }

    const operatorInbox = await tx.operatorInboxSubscription.findFirst({
      where: {
        operator_id: operatorId,
        inbox_id: targetInboxId,
      },
    });

    if (!operatorInbox) {
      throw new AppError(400, 'NOT_SUBSCRIBED', 'You are not subscribed to the target inbox');
    }

    const gracePeriod = await tx.gracePeriodAssignment.findUnique({
      where: { conversation_id: conversationId },
    });

    if (gracePeriod) {
      await tx.gracePeriodAssignment.delete({
        where: { id: gracePeriod.id },
      });
    }

    const updated = await tx.conversationRef.update({
      where: { id: conversationId },
      data: {
        inbox_id: targetInboxId,
        state: ConversationState.QUEUED,
        assigned_operator_id: null,
      },
    });

    return updated;
  });
}

export async function attachLabel(conversationId: number, labelId: number, tenantId: string) {
  const [conversation, label] = await Promise.all([
    prisma.conversationRef.findUnique({
      where: { id: conversationId },
    }),
    prisma.label.findUnique({
      where: { id: labelId },
    }),
  ]);

  if (!conversation || conversation.tenant_id !== tenantId) {
    throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found');
  }

  if (!label || label.tenant_id !== tenantId) {
    throw new AppError(404, 'LABEL_NOT_FOUND', 'Label not found');
  }

  if (label.inbox_id !== conversation.inbox_id) {
    throw new AppError(400, 'LABEL_MISMATCH', 'Label does not belong to this inbox');
  }

  const existing = await prisma.conversationLabel.findUnique({
    where: {
      conversation_id_label_id: {
        conversation_id: conversationId,
        label_id: labelId,
      },
    },
  });

  if (existing) {
    throw new AppError(409, 'LABEL_ALREADY_ATTACHED', 'Label is already attached');
  }

  const attached = await prisma.conversationLabel.create({
    data: {
      conversation_id: conversationId,
      label_id: labelId,
    },
    include: {
      label: {
        select: {
          id: true,
          name: true,
          color: true,
        },
      },
    },
  });

  return attached;
}

export async function detachLabel(conversationId: number, labelId: number, tenantId: string) {
  const conversation = await prisma.conversationRef.findUnique({
    where: { id: conversationId },
  });

  if (!conversation || conversation.tenant_id !== tenantId) {
    throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found');
  }

  const deleted = await prisma.conversationLabel.delete({
    where: {
      conversation_id_label_id: {
        conversation_id: conversationId,
        label_id: labelId,
      },
    },
  });

  return deleted;
}
