import prisma from '../db/client';
import { LabelCreateRequest, LabelUpdateRequest } from '../types';
import { AppError, ConflictError } from '../utils/errors';

export async function createLabel(request: LabelCreateRequest) {
  const { inboxId, name, color, operatorId, tenantId } = request;

  const [inbox, operator] = await Promise.all([
    prisma.inbox.findUnique({ where: { id: inboxId } }),
    prisma.operator.findUnique({ where: { id: operatorId } }),
  ]);

  if (!inbox || inbox.tenant_id !== tenantId) {
    throw new AppError(404, 'INBOX_NOT_FOUND', 'Inbox not found');
  }

  if (!operator || operator.tenant_id !== tenantId) {
    throw new AppError(404, 'OPERATOR_NOT_FOUND', 'Operator not found');
  }

  const existing = await prisma.label.findFirst({
    where: {
      inbox_id: inboxId,
      name: name.trim(),
    },
  });

  if (existing) {
    throw new ConflictError('Label with this name already exists in this inbox');
  }

  const label = await prisma.label.create({
    data: {
      tenant_id: tenantId,
      inbox_id: inboxId,
      name: name.trim(),
      color,
      created_by: operatorId,
    },
  });

  return label;
}

export async function listLabels(inboxId: number, tenantId: string) {
  const inbox = await prisma.inbox.findUnique({ where: { id: inboxId } });

  if (!inbox || inbox.tenant_id !== tenantId) {
    throw new AppError(404, 'INBOX_NOT_FOUND', 'Inbox not found');
  }

  const labels = await prisma.label.findMany({
    where: {
      inbox_id: inboxId,
    },
    include: {
      creator: {
        select: {
          id: true,
          role: true,
        },
      },
      _count: {
        select: {
          conversations: true,
        },
      },
    },
  });

  return labels;
}

export async function getLabelById(labelId: number, tenantId: string) {
  const label = await prisma.label.findUnique({
    where: { id: labelId },
    include: {
      creator: {
        select: {
          id: true,
          role: true,
        },
      },
      inbox: {
        select: {
          id: true,
          display_name: true,
        },
      },
      _count: {
        select: {
          conversations: true,
        },
      },
    },
  });

  if (!label || label.tenant_id !== tenantId) {
    throw new AppError(404, 'LABEL_NOT_FOUND', 'Label not found');
  }

  return label;
}

export async function updateLabel(request: LabelUpdateRequest) {
  const { labelId, name, color, tenantId } = request;

  const label = await prisma.label.findUnique({
    where: { id: labelId },
  });

  if (!label || label.tenant_id !== tenantId) {
    throw new AppError(404, 'LABEL_NOT_FOUND', 'Label not found');
  }

  const data: any = {};

  if (name !== undefined) {
    const existing = await prisma.label.findFirst({
      where: {
        inbox_id: label.inbox_id,
        name: name.trim(),
        NOT: {
          id: labelId,
        },
      },
    });

    if (existing) {
      throw new ConflictError('Label with this name already exists in this inbox');
    }

    data.name = name.trim();
  }

  if (color !== undefined) {
    data.color = color;
  }

  const updated = await prisma.label.update({
    where: { id: labelId },
    data,
  });

  return updated;
}

export async function deleteLabel(labelId: number, tenantId: string) {
  const label = await prisma.label.findUnique({
    where: { id: labelId },
  });

  if (!label || label.tenant_id !== tenantId) {
    throw new AppError(404, 'LABEL_NOT_FOUND', 'Label not found');
  }

  await prisma.label.delete({
    where: { id: labelId },
  });

  return { success: true };
}
