import { DEFAULT_SETTINGS, type Settings } from '../shared/contracts';

export function parseSettings(raw: unknown): Settings {
  if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
    const foldEnabled = (raw as Record<string, unknown>).foldEnabled;
    if (typeof foldEnabled === 'boolean') {
      return { foldEnabled };
    }
  }
  return { ...DEFAULT_SETTINGS };
}

export function toggleFold(settings: Settings): Settings {
  return { ...settings, foldEnabled: !settings.foldEnabled };
}
