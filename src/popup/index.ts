import { STORAGE_KEY, TOGGLE_FOLD_COMMAND, type Settings } from '../shared/contracts';
import { parseSettings } from '../core/settings';
import { shortcutText } from './shortcut-text';

const ROOM_TITLE_SWITCH = 'room-title-toggle';
const SWITCHES: ReadonlyArray<{ id: string; key: keyof Settings }> = [
  { id: 'fold-toggle', key: 'foldEnabled' },
  { id: 'alert-toggle', key: 'alertEnabled' },
  { id: ROOM_TITLE_SWITCH, key: 'alertShowsRoomTitle' },
];

async function readSettings(): Promise<Settings> {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  return parseSettings(stored[STORAGE_KEY]);
}

function findSwitch(id: string): HTMLInputElement | null {
  const element = document.getElementById(id);
  return element instanceof HTMLInputElement ? element : null;
}

function show(settings: Settings): void {
  for (const { id, key } of SWITCHES) {
    const input = findSwitch(id);
    if (input !== null) input.checked = settings[key];
  }
  const roomTitle = findSwitch(ROOM_TITLE_SWITCH);
  if (roomTitle !== null) roomTitle.disabled = !settings.alertEnabled;
}

async function start(): Promise<void> {
  show(await readSettings());

  for (const { id, key } of SWITCHES) {
    const input = findSwitch(id);
    if (input === null) continue;
    input.addEventListener('change', async () => {
      const current = await readSettings();
      await chrome.storage.local.set({ [STORAGE_KEY]: { ...current, [key]: input.checked } });
    });
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    const change = changes[STORAGE_KEY];
    if (area !== 'local' || change === undefined) return;
    show(parseSettings(change.newValue));
  });

  const hint = document.getElementById('shortcut-hint');
  if (hint === null) return;
  const commands = await chrome.commands.getAll();
  const command = commands.find((item) => item.name === TOGGLE_FOLD_COMMAND);
  hint.textContent = shortcutText(command?.shortcut);
}

void start();
