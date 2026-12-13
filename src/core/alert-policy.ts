import type { Settings } from '../shared/contracts';

const ALERT_TITLE = '답변이 끝났어요';
const NOTHING_TO_SHOW = '제타 탭에서 확인해 보세요';
const ROOM_TITLE_LIMIT = 30;

export interface ViewState {
  visible: boolean;
  focused: boolean;
}

export interface AlertText {
  title: string;
  message: string;
}

export function shouldAlert(view: ViewState, settings: Settings): boolean {
  if (!settings.alertEnabled) return false;
  return !(view.visible && view.focused);
}

export function formatDuration(durationMs: number): string {
  const totalSeconds = Math.max(1, Math.round(durationMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes === 0) return `${seconds}초`;
  if (seconds === 0) return `${minutes}분`;
  return `${minutes}분 ${seconds}초`;
}

function shortRoomTitle(roomTitle: string): string {
  const letters = Array.from(roomTitle.trim());
  if (letters.length <= ROOM_TITLE_LIMIT) return letters.join('');
  return `${letters.slice(0, ROOM_TITLE_LIMIT).join('')}…`;
}

export function formatAlert(
  roomTitle: string | null,
  durationMs: number | null,
  settings: Settings,
): AlertText {
  const shownTitle =
    settings.alertShowsRoomTitle && roomTitle !== null ? shortRoomTitle(roomTitle) : '';
  const took = durationMs === null ? '' : `${formatDuration(durationMs)} 걸렸어요`;
  const parts = [shownTitle, took].filter((part) => part !== '');
  return {
    title: ALERT_TITLE,
    message: parts.length === 0 ? NOTHING_TO_SHOW : parts.join(', '),
  };
}
