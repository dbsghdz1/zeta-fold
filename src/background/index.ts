import { STORAGE_KEY, TOGGLE_FOLD_COMMAND, type Settings } from '../shared/contracts';
import { parseSettings, toggleFold } from '../core/settings';

async function readSettings(): Promise<Settings> {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  return parseSettings(stored[STORAGE_KEY]);
}

async function showBadge(settings: Settings): Promise<void> {
  await chrome.action.setBadgeBackgroundColor({ color: '#0f766e' });
  await chrome.action.setBadgeText({ text: settings.foldEnabled ? 'ON' : '' });
}

async function syncBadge(): Promise<void> {
  await showBadge(await readSettings());
}

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== TOGGLE_FOLD_COMMAND) return;
  await chrome.storage.local.set({ [STORAGE_KEY]: toggleFold(await readSettings()) });
});

chrome.storage.onChanged.addListener((changes, area) => {
  const change = changes[STORAGE_KEY];
  if (area !== 'local' || change === undefined) return;
  void showBadge(parseSettings(change.newValue));
});

chrome.runtime.onInstalled.addListener(() => void syncBadge());
chrome.runtime.onStartup.addListener(() => void syncBadge());

void syncBadge();
