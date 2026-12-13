import {
  PENDING_REPLY_PREFIX,
  REPLY_NOTIFICATION_PREFIX,
  type AlertDecision,
  type PendingReply,
  type ReplyEnded,
  type ReplyKind,
  type ReplySeen,
} from '../shared/contracts';

function isRecord(raw: unknown): raw is Record<string, unknown> {
  return typeof raw === 'object' && raw !== null && !Array.isArray(raw);
}

function isReplyKind(raw: unknown): raw is ReplyKind {
  return raw === 'send' || raw === 'regenerate';
}

function isDuration(raw: unknown): raw is number {
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= 0;
}

export function parseReplyEnded(raw: unknown): ReplyEnded | null {
  if (!isRecord(raw) || raw.type !== 'reply-ended' || !isReplyKind(raw.kind)) return null;
  if (raw.durationMs !== null && !isDuration(raw.durationMs)) return null;
  return { type: 'reply-ended', kind: raw.kind, durationMs: raw.durationMs };
}

export function isReplySeen(raw: unknown): raw is ReplySeen {
  return isRecord(raw) && raw.type === 'reply-seen';
}

export function parseAlertDecision(raw: unknown): AlertDecision | null {
  if (!isRecord(raw) || typeof raw.alert !== 'boolean') return null;
  if (raw.roomTitle !== null && typeof raw.roomTitle !== 'string') return null;
  return { alert: raw.alert, roomTitle: raw.roomTitle };
}

export function parsePendingReply(raw: unknown): PendingReply | null {
  if (!isRecord(raw) || !isReplyKind(raw.kind) || !isDuration(raw.startedAt)) return null;
  return { kind: raw.kind, startedAt: raw.startedAt };
}

export function pendingReplyKey(requestId: string): string {
  return PENDING_REPLY_PREFIX + requestId;
}

export function replyNotificationId(tabId: number): string {
  return REPLY_NOTIFICATION_PREFIX + String(tabId);
}

export function tabIdOfReplyNotification(id: string): number | null {
  if (!id.startsWith(REPLY_NOTIFICATION_PREFIX)) return null;
  const rest = id.slice(REPLY_NOTIFICATION_PREFIX.length);
  if (!/^\d+$/.test(rest)) return null;
  const tabId = Number(rest);
  return Number.isSafeInteger(tabId) ? tabId : null;
}
