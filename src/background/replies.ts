import type { AlertDecision, PendingReply, ReplyEnded } from '../shared/contracts';
import { parseAlertDecision, parsePendingReply, pendingReplyKey } from '../core/messages';
import { elapsedMs, replyCompleted } from '../core/reply-outcome';
import { REPLY_REQUEST_PATTERNS, matchReplyRequest } from '../zeta/reply-request';
import { showReplyAlert } from './alerts';
import { quietly } from './quietly';

const TOP_FRAME = 0;

interface RequestMoment {
  requestId: string;
  url: string;
  method: string;
  tabId: number;
  timeStamp: number;
}

async function takePending(requestId: string): Promise<PendingReply | null> {
  const key = pendingReplyKey(requestId);
  const stored = await chrome.storage.session.get(key);
  await chrome.storage.session.remove(key);
  return parsePendingReply(stored[key]);
}

async function askPage(tabId: number, ended: ReplyEnded): Promise<AlertDecision | null> {
  try {
    const answer: unknown = await chrome.tabs.sendMessage(tabId, ended, { frameId: TOP_FRAME });
    return parseAlertDecision(answer);
  } catch {
    return null;
  }
}

async function remember(details: RequestMoment): Promise<void> {
  const kind = matchReplyRequest(details.url, details.method);
  if (kind === null || details.tabId < 0) return;
  const pending: PendingReply = { kind, startedAt: details.timeStamp };
  await chrome.storage.session.set({ [pendingReplyKey(details.requestId)]: pending });
}

async function forget(details: RequestMoment): Promise<void> {
  if (matchReplyRequest(details.url, details.method) === null) return;
  await takePending(details.requestId);
}

async function finish(details: RequestMoment, statusCode: number): Promise<void> {
  const kind = matchReplyRequest(details.url, details.method);
  if (kind === null) return;
  const pending = await takePending(details.requestId);
  if (details.tabId < 0 || !replyCompleted(statusCode)) return;

  const durationMs = elapsedMs(pending?.startedAt, details.timeStamp);
  const decision = await askPage(details.tabId, { type: 'reply-ended', kind, durationMs });
  if (decision === null || !decision.alert) return;
  await showReplyAlert(details.tabId, decision.roomTitle, durationMs);
}

export function registerReplyListeners(): void {
  const filter = { urls: REPLY_REQUEST_PATTERNS };
  chrome.webRequest.onBeforeRequest.addListener((details) => {
    quietly(remember(details));
  }, filter);
  chrome.webRequest.onCompleted.addListener((details) => {
    quietly(finish(details, details.statusCode));
  }, filter);
  chrome.webRequest.onErrorOccurred.addListener((details) => {
    quietly(forget(details));
  }, filter);
}
