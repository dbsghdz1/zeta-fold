import { STORAGE_KEY, TOGGLE_FOLD_COMMAND, type Settings } from '../shared/contracts';
import { parseSettings } from '../core/settings';
import { shortcutText } from './shortcut-text';

async function readSettings(): Promise<Settings> {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  return parseSettings(stored[STORAGE_KEY]);
}

async function start(): Promise<void> {
  const toggle = document.getElementById('fold-toggle');
  const hint = document.getElementById('shortcut-hint');
  if (!(toggle instanceof HTMLInputElement) || hint === null) return;

  toggle.checked = (await readSettings()).foldEnabled;

  toggle.addEventListener('change', async () => {
    const current = await readSettings();
    await chrome.storage.local.set({
      [STORAGE_KEY]: { ...current, foldEnabled: toggle.checked },
    });
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    const change = changes[STORAGE_KEY];
    if (area !== 'local' || change === undefined) return;
    toggle.checked = parseSettings(change.newValue).foldEnabled;
  });

  const commands = await chrome.commands.getAll();
  const command = commands.find((item) => item.name === TOGGLE_FOLD_COMMAND);
  hint.textContent = shortcutText(command?.shortcut);
}

void start();
