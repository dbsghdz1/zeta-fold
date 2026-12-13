import type { ReplyKind } from '../shared/contracts';

const API_HOST = 'api.zeta-ai.io';
const SEND_PATH = /^\/v1\/rooms\/[^/]+\/messages\/stream$/;
const REGENERATE_PATH = /^\/v1\/rooms\/[^/]+\/messages\/[^/]+\/candidates\/stream$/;

export const REPLY_REQUEST_PATTERNS = ['https://api.zeta-ai.io/v1/rooms/*'];

export function matchReplyRequest(url: string, method: string): ReplyKind | null {
  if (method.toUpperCase() !== 'POST') return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' || parsed.hostname !== API_HOST) return null;
  if (SEND_PATH.test(parsed.pathname)) return 'send';
  if (REGENERATE_PATH.test(parsed.pathname)) return 'regenerate';
  return null;
}
