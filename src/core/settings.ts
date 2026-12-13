import { DEFAULT_SETTINGS, type Settings } from '../shared/contracts';

function readFlag(source: Record<string, unknown>, key: keyof Settings): boolean {
  const value = source[key];
  return typeof value === 'boolean' ? value : DEFAULT_SETTINGS[key];
}

export function parseSettings(raw: unknown): Settings {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ...DEFAULT_SETTINGS };
  }
  const source = raw as Record<string, unknown>;
  return {
    foldEnabled: readFlag(source, 'foldEnabled'),
    alertEnabled: readFlag(source, 'alertEnabled'),
    alertShowsRoomTitle: readFlag(source, 'alertShowsRoomTitle'),
  };
}

export function toggleFold(settings: Settings): Settings {
  return { ...settings, foldEnabled: !settings.foldEnabled };
}
