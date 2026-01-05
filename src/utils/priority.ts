import { PriorityScoreParams } from '../types';

export function calculatePriorityScore(params: PriorityScoreParams): number {
  const { messageCount, lastMessageAt, alpha, beta, maxMessageCount, maxDelayMinutes } = params;

  const normalizedMessageCount = messageCount / maxMessageCount;

  const delayMinutes = (Date.now() - lastMessageAt.getTime()) / (1000 * 60);
  const normalizedDelay = Math.min(delayMinutes / maxDelayMinutes, 1);

  const priorityScore = alpha * normalizedMessageCount + beta * normalizedDelay;

  return Math.round(priorityScore * 10000) / 10000;
}

export function normalizePriorityScores(
  conversations: Array<{ id: number; message_count: number; last_message_at: Date }>,
  alpha: number,
  beta: number,
  maxMessageCount: number,
  maxDelayMinutes: number
): Array<{ id: number; priority_score: number }> {
  return conversations.map((conv) => ({
    id: conv.id,
    priority_score: calculatePriorityScore({
      messageCount: conv.message_count,
      lastMessageAt: conv.last_message_at,
      alpha,
      beta,
      maxMessageCount,
      maxDelayMinutes,
    }),
  }));
}

export function getPriorityPercentile(
  score: number,
  minScore: number,
  maxScore: number
): number {
  if (maxScore === minScore) return 50;
  return ((score - minScore) / (maxScore - minScore)) * 100;
}
