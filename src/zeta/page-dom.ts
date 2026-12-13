const ROOM_TITLE_BUTTON = 'button[aria-label="Open plot profile"]';

export function readRoomTitle(root: ParentNode): string | null {
  const text = root.querySelector(ROOM_TITLE_BUTTON)?.textContent ?? '';
  const title = text.replace(/\s+/g, ' ').trim();
  return title === '' ? null : title;
}
