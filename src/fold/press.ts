import { isOnRefold, pieceLineTop } from '../core/geometry';
import { findScrollerOffLatest, holderOf } from '../zeta/chat-dom';
import { firstMarkedIn, isLastMarked, isOpen, markedPieceFrom, setOpen } from './marks';
import { keepInPlace, type Anchor } from './place';

interface Pressed {
  piece: HTMLElement;
  holder: HTMLElement;
}

function pressedPiece(target: EventTarget | null): Pressed | null {
  const piece = markedPieceFrom(target);
  const holder = piece === null ? null : holderOf(piece);
  return piece === null || holder === null ? null : { piece, holder };
}

function firstLineTop(piece: HTMLElement): number {
  return (piece.getClientRects().item(0) ?? piece.getBoundingClientRect()).top;
}

function firstLineOf({ piece, holder }: Pressed): Anchor {
  const first = firstMarkedIn(holder) ?? piece;
  const top = (): number =>
    pieceLineTop(holder.getBoundingClientRect().top, firstLineTop(first), firstLineTop(piece));
  return { element: holder, top };
}

function setHolderOpen(pressed: Pressed, open: boolean): void {
  keepInPlace(firstLineOf(pressed), findScrollerOffLatest(document), () => setOpen(pressed.holder, open));
}

function isSelectingText(): boolean {
  const selection = window.getSelection();
  return selection !== null && !selection.isCollapsed;
}

function lastTextLine(piece: HTMLElement): DOMRect | null {
  const range = document.createRange();
  range.selectNodeContents(piece);
  const lines = range.getClientRects();
  return lines.item(lines.length - 1);
}

function isRefoldClick(event: MouseEvent, piece: HTMLElement): boolean {
  const line = lastTextLine(piece);
  const point = { x: event.clientX, y: event.clientY };
  return isLastMarked(piece) && line !== null && isOnRefold(point, line, piece.getBoundingClientRect());
}

export function onClick(event: MouseEvent): void {
  const pressed = isSelectingText() ? null : pressedPiece(event.target);
  if (pressed === null) {
    return;
  }
  if (!isOpen(pressed.holder)) {
    setHolderOpen(pressed, true);
  } else if (isRefoldClick(event, pressed.piece)) {
    setHolderOpen(pressed, false);
  }
}

export function onKeydown(event: KeyboardEvent): void {
  if (event.repeat || (event.key !== 'Enter' && event.key !== ' ')) {
    return;
  }
  const pressed = pressedPiece(event.target);
  if (pressed === null || pressed.piece !== event.target) {
    return;
  }
  event.preventDefault();
  setHolderOpen(pressed, !isOpen(pressed.holder));
}
