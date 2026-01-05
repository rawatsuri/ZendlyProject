import { Role, ConversationState, OperatorStatusType, GraceReason } from '@prisma/client';

export interface TenantContext {
  tenantId: string;
  operatorId: number;
  role: Role;
}

export interface AllocationRequest {
  tenantId: string;
  operatorId: number;
  inboxIds: number[];
}

export interface PriorityScoreParams {
  messageCount: number;
  lastMessageAt: Date;
  alpha: number;
  beta: number;
  maxMessageCount: number;
  maxDelayMinutes: number;
}

export interface ConversationFilters {
  inboxId?: number;
  state?: ConversationState;
  operatorId?: number;
  labelId?: number;
  phone?: string;
}

export interface ConversationSort {
  field: 'last_message_at' | 'message_count' | 'priority_score' | 'created_at';
  order: 'asc' | 'desc';
}

export interface PaginationParams {
  page?: number;
  limit?: number;
}

export interface ClaimRequest {
  conversationId: number;
  operatorId: number;
  tenantId: string;
}

export interface ResolveRequest {
  conversationId: number;
  operatorId: number;
  tenantId: string;
}

export interface ReassignRequest {
  conversationId: number;
  currentOperatorId: number;
  newOperatorId: number;
  tenantId: string;
}

export interface DeallocateRequest {
  conversationId: number;
  operatorId: number;
  tenantId: string;
  reason: GraceReason;
}

export interface MoveInboxRequest {
  conversationId: number;
  operatorId: number;
  targetInboxId: number;
  tenantId: string;
}

export interface LabelCreateRequest {
  inboxId: number;
  name: string;
  color?: string;
  operatorId: number;
  tenantId: string;
}

export interface LabelUpdateRequest {
  labelId: number;
  name?: string;
  color?: string;
  tenantId: string;
}

export interface OperatorStatusUpdate {
  operatorId: number;
  status: OperatorStatusType;
  tenantId: string;
}

export interface OrchestratorMessage {
  id: string;
  conversationId: string;
  content: string;
  direction: 'inbound' | 'outbound';
  timestamp: Date;
}

export interface ContactSnapshot {
  phoneNumber: string;
  name?: string;
  email?: string;
  lastSeen?: Date;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}

export interface ConversationWithLabels {
  id: number;
  tenant_id: string;
  inbox_id: number;
  external_conversation_id: string;
  customer_phone_number: string;
  state: ConversationState;
  assigned_operator_id: number | null;
  last_message_at: Date;
  message_count: number;
  priority_score: number;
  created_at: Date;
  updated_at: Date;
  resolved_at: Date | null;
  labels: Array<{
    id: number;
    name: string;
    color: string | null;
  }>;
  inbox?: {
    id: number;
    display_name: string;
    phone_number: string;
  };
  assignedOperator?: {
    id: number;
    role: Role;
  };
}
