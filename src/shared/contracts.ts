export const STORAGE_KEY = 'settings';
export const TOGGLE_FOLD_COMMAND = 'toggle-fold';
export const ZETA_ORIGIN = 'https://zeta-ai.io';

export interface Settings {
  foldEnabled: boolean;
}

export const DEFAULT_SETTINGS: Settings = { foldEnabled: false };
