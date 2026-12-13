import { STORAGE_KEY, type Settings } from '../shared/contracts';
import { parseSettings } from '../core/settings';

export async function readSettings(): Promise<Settings> {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  return parseSettings(stored[STORAGE_KEY]);
}
