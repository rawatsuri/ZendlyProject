import prisma from '../db/client';
import { AppError } from '../utils/errors';

export async function listOperatorInboxes(operatorId: number, tenantId: string) {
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

  const inboxes = subscriptions.map((sub) => sub.inbox);

  return inboxes;
}

export async function getInboxById(inboxId: number, tenantId: string) {
  const inbox = await prisma.inbox.findUnique({
    where: { id: inboxId },
  });

  if (!inbox || inbox.tenant_id !== tenantId) {
    throw new AppError(404, 'INBOX_NOT_FOUND', 'Inbox not found');
  }

  return inbox;
}

export async function listAllInboxes(tenantId: string) {
  const inboxes = await prisma.inbox.findMany({
    where: {
      tenant_id: tenantId,
    },
    include: {
      _count: {
        select: {
          conversations: {
            where: {
              state: 'QUEUED',
            },
          },
          operators: true,
        },
      },
    },
  });

  return inboxes;
}

export async function subscribeOperatorToInbox(operatorId: number, inboxId: number, tenantId: string) {
  const [operator, inbox] = await Promise.all([
    prisma.operator.findUnique({ where: { id: operatorId } }),
    prisma.inbox.findUnique({ where: { id: inboxId } }),
  ]);

  if (!operator || operator.tenant_id !== tenantId) {
    throw new AppError(404, 'OPERATOR_NOT_FOUND', 'Operator not found');
  }

  if (!inbox || inbox.tenant_id !== tenantId) {
    throw new AppError(404, 'INBOX_NOT_FOUND', 'Inbox not found');
  }

  const existing = await prisma.operatorInboxSubscription.findUnique({
    where: {
      operator_id_inbox_id: {
        operator_id: operatorId,
        inbox_id: inboxId,
      },
    },
  });

  if (existing) {
    throw new AppError(409, 'ALREADY_SUBSCRIBED', 'Operator is already subscribed to this inbox');
  }

  const subscription = await prisma.operatorInboxSubscription.create({
    data: {
      operator_id: operatorId,
      inbox_id: inboxId,
    },
  });

  return subscription;
}

export async function unsubscribeOperatorFromInbox(operatorId: number, inboxId: number, tenantId: string) {
  const subscription = await prisma.operatorInboxSubscription.findUnique({
    where: {
      operator_id_inbox_id: {
        operator_id: operatorId,
        inbox_id: inboxId,
      },
    },
  });

  if (!subscription) {
    throw new AppError(404, 'SUBSCRIPTION_NOT_FOUND', 'Subscription not found');
  }

  const inbox = await prisma.inbox.findUnique({
    where: { id: inboxId },
  });

  if (inbox?.tenant_id !== tenantId) {
    throw new AppError(403, 'INVALID_TENANT', 'Invalid tenant');
  }

  await prisma.operatorInboxSubscription.delete({
    where: {
      operator_id_inbox_id: {
        operator_id: operatorId,
        inbox_id: inboxId,
      },
    },
  });

  return { success: true };
}
