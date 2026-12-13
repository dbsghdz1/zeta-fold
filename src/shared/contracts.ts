export const STORAGE_KEY = 'settings';
export const TOGGLE_FOLD_COMMAND = 'toggle-fold';
export const ZETA_ORIGIN = 'https://zeta-ai.io';
export const PENDING_REPLY_PREFIX = 'reply:';
export const REPLY_NOTIFICATION_PREFIX = 'reply-done:';

export interface Settings {
  foldEnabled: boolean;
  alertEnabled: boolean;
  alertShowsRoomTitle: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  foldEnabled: false,
  alertEnabled: true,
  alertShowsRoomTitle: true,
};

export type ReplyKind = 'send' | 'regenerate';

export interface ReplyEnded {
  type: 'reply-ended';
  kind: ReplyKind;
  durationMs: number | null;
}

export interface AlertDecision {
  alert: boolean;
  roomTitle: string | null;
}

export interface ReplySeen {
  type: 'reply-seen';
}

export interface PendingReply {
  kind: ReplyKind;
  startedAt: number;
}
