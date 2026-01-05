import { ConversationState, OperatorStatusType, Role, GraceReason } from '@prisma/client';

export const CONVERSATION_STATES = Object.values(ConversationState);
export const OPERATOR_STATUSES = Object.values(OperatorStatusType);
export const ROLES = Object.values(Role);
export const GRACE_REASONS = Object.values(GraceReason);

export function isValidPhoneNumber(phone: string): boolean {
  const phoneRegex = /^\+?[\d\s-()]{10,20}$/;
  return phoneRegex.test(phone);
}

export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

export function isValidHexColor(color: string): boolean {
  const hexColorRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
  return hexColorRegex.test(color);
}

export function isValidUUID(uuid: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
}

export function sanitizeString(input: string, maxLength: number = 255): string {
  return input.trim().slice(0, maxLength);
}

export function validatePagination(page: number, limit: number, maxLimit: number = 100): { skip: number; take: number } {
  const validPage = Math.max(1, page || 1);
  const validLimit = Math.min(Math.max(1, limit || 50), maxLimit);
  return {
    skip: (validPage - 1) * validLimit,
    take: validLimit,
  };
}

export function validatePriorityWeights(alpha: number, beta: number): boolean {
  return alpha >= 0 && beta >= 0 && Math.abs(alpha + beta - 1) < 0.01;
}

export function validateGracePeriod(minutes: number): boolean {
  return minutes > 0 && minutes <= 1440;
}

export function isValidDateRange(startDate?: Date, endDate?: Date): boolean {
  if (!startDate && !endDate) return true;
  if (!startDate || !endDate) return false;
  return startDate <= endDate;
}

export function normalizePaginationParams(params: any) {
  const page = parseInt(params.page) || 1;
  const limit = parseInt(params.limit) || 50;
  return { page, limit };
}
