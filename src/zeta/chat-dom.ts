import { ZETA_ORIGIN } from '../shared/contracts';

const MESSAGE = '.message-context-menu-trigger';
const CHARACTER_BUBBLE = '.self-start';
const NARRATION_BLOCK = '.bg-gray-main';
const MESSAGE_TEXT = '.chat';
const SCROLLER_CLASS = 'overflow-y-auto';

export function isZetaChatFrame(origins: readonly string[]): boolean {
  return origins.length > 0 && origins[origins.length - 1] === ZETA_ORIGIN;
}

export function findScroller(root: ParentNode): HTMLElement | null {
  const first = root.querySelector<HTMLElement>(MESSAGE);
  if (first === null) {
    return null;
  }
  let node = first.parentElement;
  while (node !== null) {
    if (node.classList.contains(SCROLLER_CLASS)) {
      return node;
    }
    node = node.parentElement;
  }
  return null;
}

export function isAtLatest(scroller: HTMLElement): boolean {
  return Math.abs(scroller.scrollTop) < 1;
}

export function findScrollerOffLatest(root: ParentNode): HTMLElement | null {
  const scroller = findScroller(root);
  return scroller === null || isAtLatest(scroller) ? null : scroller;
}

export function findPieces(root: ParentNode): HTMLElement[] {
  const pieces: HTMLElement[] = [];
  for (const piece of root.querySelectorAll<HTMLElement>(`${MESSAGE_TEXT} em`)) {
    if (holderOf(piece) !== null) {
      pieces.push(piece);
    }
  }
  return pieces;
}

export function holderOf(piece: Element): HTMLElement | null {
  if (piece.closest(MESSAGE_TEXT) === null) {
    return null;
  }
  const message = piece.closest<HTMLElement>(MESSAGE);
  if (message === null) {
    return null;
  }
  return message.matches(`${CHARACTER_BUBBLE}, ${NARRATION_BLOCK}`) ? message : null;
}
