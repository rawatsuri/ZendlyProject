import axios, { AxiosInstance } from 'axios';

const orchestratorBaseUrl = process.env.ORCHESTRATOR_BASE_URL || 'http://localhost:4000';
const orchestratorApiKey = process.env.ORCHESTRATOR_API_KEY;

const orchestratorClient: AxiosInstance = axios.create({
  baseURL: orchestratorBaseUrl,
  headers: {
    'Content-Type': 'application/json',
    ...(orchestratorApiKey && { 'X-API-Key': orchestratorApiKey }),
  },
  timeout: 30000,
});

export interface MessageHistoryParams {
  conversationId: string;
  limit?: number;
  before?: Date;
}

export interface MessageHistoryItem {
  id: string;
  conversation_id: string;
  content: string;
  direction: 'inbound' | 'outbound';
  created_at: Date;
}

export async function getConversationHistory(params: MessageHistoryParams) {
  try {
    const { conversationId, limit = 50, before } = params;

    const queryParams: any = {
      limit,
    };

    if (before) {
      queryParams.before = before.toISOString();
    }

    const response = await orchestratorClient.get(
      `/api/conversations/${conversationId}/messages`,
      { params: queryParams }
    );

    return response.data;
  } catch (error: any) {
    if (error.response) {
      throw new Error(`Orchestrator error: ${error.response.data?.message || error.response.statusText}`);
    }
    throw new Error(`Failed to fetch conversation history: ${error.message}`);
  }
}

export async function getContactSnapshot(phoneNumber: string) {
  try {
    const response = await orchestratorClient.get(`/api/contacts/${phoneNumber}`);
    return response.data;
  } catch (error: any) {
    if (error.response?.status === 404) {
      return null;
    }
    if (error.response) {
      throw new Error(`Orchestrator error: ${error.response.data?.message || error.response.statusText}`);
    }
    throw new Error(`Failed to fetch contact snapshot: ${error.message}`);
  }
}

export async function notifyConversationResolved(externalConversationId: string) {
  try {
    await orchestratorClient.post(`/api/conversations/${externalConversationId}/resolved`);
    return { success: true };
  } catch (error: any) {
    console.error('Failed to notify orchestrator of resolution:', error.message);
    return { success: false, error: error.message };
  }
}

export async function notifyConversationReassigned(
  externalConversationId: string,
  fromOperatorId: number,
  toOperatorId: number
) {
  try {
    await orchestratorClient.post(`/api/conversations/${externalConversationId}/reassigned`, {
      from_operator_id: fromOperatorId,
      to_operator_id: toOperatorId,
    });
    return { success: true };
  } catch (error: any) {
    console.error('Failed to notify orchestrator of reassignment:', error.message);
    return { success: false, error: error.message };
  }
}

export async function syncConversationMetadata(externalConversationId: string) {
  try {
    const response = await orchestratorClient.get(`/api/conversations/${externalConversationId}/metadata`);
    return response.data;
  } catch (error: any) {
    console.error('Failed to sync conversation metadata:', error.message);
    return null;
  }
}
