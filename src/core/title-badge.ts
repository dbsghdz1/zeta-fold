const BADGE = '● 답변 도착';
const SEPARATOR = ' | ';

export function hasBadge(title: string): boolean {
  return title === BADGE || title.startsWith(BADGE + SEPARATOR);
}

export function addBadge(title: string): string {
  if (hasBadge(title)) return title;
  return title === '' ? BADGE : BADGE + SEPARATOR + title;
}

export function removeBadge(title: string): string {
  if (title === BADGE) return '';
  if (title.startsWith(BADGE + SEPARATOR)) return title.slice((BADGE + SEPARATOR).length);
  return title;
}
