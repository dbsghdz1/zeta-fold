import { formatAlert } from '../core/alert-policy';
import { isReplySeen, replyNotificationId, tabIdOfReplyNotification } from '../core/messages';
import { quietly } from './quietly';
import { readSettings } from './settings-store';

const ICON_PATH = 'icons/icon128.png';

const beingMade = new Map<number, Promise<void>>();

async function makeReplyAlert(
  tabId: number,
  roomTitle: string | null,
  durationMs: number | null,
): Promise<void> {
  const text = formatAlert(roomTitle, durationMs, await readSettings());
  await chrome.notifications.create(replyNotificationId(tabId), {
    type: 'basic',
    iconUrl: chrome.runtime.getURL(ICON_PATH),
    title: text.title,
    message: text.message,
  });
}

export function showReplyAlert(
  tabId: number,
  roomTitle: string | null,
  durationMs: number | null,
): Promise<void> {
  const making = makeReplyAlert(tabId, roomTitle, durationMs).finally(() => {
    if (beingMade.get(tabId) === making) beingMade.delete(tabId);
  });
  beingMade.set(tabId, making);
  return making;
}

async function clearReplyAlert(tabId: number): Promise<void> {
  await beingMade.get(tabId)?.catch(() => undefined);
  await chrome.notifications.clear(replyNotificationId(tabId));
}

async function bringTabToFront(notificationId: string): Promise<void> {
  const tabId = tabIdOfReplyNotification(notificationId);
  if (tabId === null) return;
  await chrome.notifications.clear(notificationId);
  try {
    const tab = await chrome.tabs.update(tabId, { active: true });
    if (tab !== undefined) await chrome.windows.update(tab.windowId, { focused: true });
  } catch {
    return;
  }
}

export function registerAlertListeners(): void {
  chrome.notifications.onClicked.addListener((notificationId) => {
    quietly(bringTabToFront(notificationId));
  });

  chrome.runtime.onMessage.addListener((message: unknown, sender) => {
    const tabId = sender.tab?.id;
    if (!isReplySeen(message) || tabId === undefined) return;
    quietly(clearReplyAlert(tabId));
  });

  chrome.tabs.onRemoved.addListener((tabId) => {
    quietly(clearReplyAlert(tabId));
  });
}
