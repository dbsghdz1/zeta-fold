import { ZETA_ORIGIN } from '../shared/contracts';

const MESSAGE = '.message-context-menu-trigger';
const MINE = '.self-end.bg-bubble-user';
const SCROLLER_CLASS = 'overflow-y-auto';
const PIECE = '.chat em';

function isMine(message: Element): boolean {
  return message.matches(MINE);
}

function holderFor(piece: Element): HTMLElement | null {
  const holder = piece.closest<HTMLElement>(MESSAGE);
  if (holder === null || isMine(holder)) {
    return null;
  }
  return holder;
}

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

export function findPieces(root: ParentNode): HTMLElement[] {
  const pieces: HTMLElement[] = [];
  for (const piece of root.querySelectorAll<HTMLElement>(PIECE)) {
    if (holderFor(piece) !== null) {
      pieces.push(piece);
    }
  }
  return pieces;
}

export function holderOf(piece: Element): HTMLElement | null {
  const chat = piece.closest('.chat');
  if (chat === null) {
    return null;
  }
  return holderFor(piece);
}
