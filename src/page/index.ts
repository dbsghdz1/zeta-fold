import { STORAGE_KEY, type AlertDecision, type ReplySeen } from '../shared/contracts';
import { shouldAlert, type ViewState } from '../core/alert-policy';
import { parseReplyEnded } from '../core/messages';
import { parseSettings } from '../core/settings';
import { addBadge, hasBadge, removeBadge } from '../core/title-badge';
import { readRoomTitle } from '../zeta/page-dom';

const SEEN_CHECK_MS = 1000;
const NO_ALERT: AlertDecision = { alert: false, roomTitle: null };

let seenTimer: number | undefined;
let alertFromBeforeLoad = true;

function readView(): ViewState {
  return { visible: document.visibilityState === 'visible', focused: document.hasFocus() };
}

function isLooking(): boolean {
  const view = readView();
  return view.visible && view.focused;
}

function tellSeen(): void {
  const seen: ReplySeen = { type: 'reply-seen' };
  try {
    chrome.runtime.sendMessage(seen).catch(() => undefined);
  } catch {
    return;
  }
}

function keepBadge(): void {
  if (seenTimer === undefined || hasBadge(document.title)) return;
  document.title = addBadge(document.title);
}

function checkSeen(): void {
  if (!isLooking()) {
    keepBadge();
    return;
  }
  if (seenTimer === undefined && !alertFromBeforeLoad) return;
  if (seenTimer !== undefined) {
    window.clearInterval(seenTimer);
    seenTimer = undefined;
    document.title = removeBadge(document.title);
  }
  alertFromBeforeLoad = false;
  tellSeen();
}

function markUnseen(): void {
  document.title = addBadge(document.title);
  if (seenTimer === undefined) seenTimer = window.setInterval(checkSeen, SEEN_CHECK_MS);
}

async function decide(): Promise<AlertDecision> {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  const settings = parseSettings(stored[STORAGE_KEY]);
  if (!shouldAlert(readView(), settings)) return NO_ALERT;
  markUnseen();
  return { alert: true, roomTitle: readRoomTitle(document) };
}

chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
  if (parseReplyEnded(message) === null) return false;
  decide().then(sendResponse, () => sendResponse(NO_ALERT));
  return true;
});

document.addEventListener('visibilitychange', checkSeen);
window.addEventListener('focus', checkSeen);
checkSeen();
