import { formatAlert } from '../core/alert-policy';
import { isReplySeen, replyNotificationId, tabIdOfReplyNotification } from '../core/messages';
import { readSettings } from './settings-store';

const ICON_PATH = 'icons/icon128.png';

export async function showReplyAlert(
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

async function clearReplyAlert(tabId: number): Promise<void> {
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
    void bringTabToFront(notificationId);
  });

  chrome.runtime.onMessage.addListener((message: unknown, sender) => {
    const tabId = sender.tab?.id;
    if (!isReplySeen(message) || tabId === undefined) return;
    void clearReplyAlert(tabId);
  });

  chrome.tabs.onRemoved.addListener((tabId) => {
    void clearReplyAlert(tabId);
  });
}
