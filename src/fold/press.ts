import { isOnRefold } from '../core/geometry';
import { findScroller, holderOf } from '../zeta/chat-dom';
import { isLastMarked, isOpen, markedPieceFrom, setOpen } from './marks';
import { keepInPlace } from './place';

interface Pressed {
  piece: HTMLElement;
  holder: HTMLElement;
}

function pressedPiece(target: EventTarget | null): Pressed | null {
  const piece = markedPieceFrom(target);
  const holder = piece === null ? null : holderOf(piece);
  return piece === null || holder === null ? null : { piece, holder };
}

function setHolderOpen(holder: HTMLElement, open: boolean): void {
  keepInPlace(holder, findScroller(document), () => setOpen(holder, open));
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
    setHolderOpen(pressed.holder, true);
  } else if (isRefoldClick(event, pressed.piece)) {
    setHolderOpen(pressed.holder, false);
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
  setHolderOpen(pressed.holder, !isOpen(pressed.holder));
}
