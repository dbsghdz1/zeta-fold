const ROOT_ATTR = 'data-zf-on';
const FIRST_ATTR = 'data-zf-first';
const LAST_ATTR = 'data-zf-last';
const OPEN_ATTR = 'data-zf-open';
const FONT_SIZE_VAR = '--zf-font-size';
const LINE_HEIGHT_VAR = '--zf-line-height';
const PIECE_SELECTOR = `em[${FIRST_ATTR}]`;

export interface PieceMetrics {
  fontSize: string;
  lineHeight: string;
}

export interface PieceMark {
  piece: HTMLElement;
  first: string | null;
}

function writeAttr(element: Element, name: string, value: string): void {
  if (element.getAttribute(name) !== value) {
    element.setAttribute(name, value);
  }
}

function writeVar(element: HTMLElement, name: string, value: string): void {
  if (element.style.getPropertyValue(name) !== value) {
    element.style.setProperty(name, value);
  }
}

function dropAttr(element: Element, name: string): void {
  if (element.hasAttribute(name)) {
    element.removeAttribute(name);
  }
}

function dropPieceAttrs(piece: Element): void {
  dropAttr(piece, FIRST_ATTR);
  dropAttr(piece, LAST_ATTR);
  dropAttr(piece, 'role');
  dropAttr(piece, 'tabindex');
  dropAttr(piece, 'aria-expanded');
}

export function setRoot(html: HTMLElement, on: boolean, metrics: PieceMetrics | null): void {
  if (on) {
    writeAttr(html, ROOT_ATTR, '');
    if (metrics !== null) {
      writeVar(html, FONT_SIZE_VAR, metrics.fontSize);
      writeVar(html, LINE_HEIGHT_VAR, metrics.lineHeight);
    }
    return;
  }
  dropAttr(html, ROOT_ATTR);
  html.style.removeProperty(FONT_SIZE_VAR);
  html.style.removeProperty(LINE_HEIGHT_VAR);
  if (html.getAttribute('style') === '') {
    html.removeAttribute('style');
  }
}

export function isOpen(holder: HTMLElement): boolean {
  return holder.hasAttribute(OPEN_ATTR);
}

export function syncHolder(holder: HTMLElement, marks: readonly PieceMark[]): void {
  const expanded = isOpen(holder) ? 'true' : 'false';
  let lastIndex = -1;
  marks.forEach((mark, index) => {
    if (mark.first !== null) {
      lastIndex = index;
    }
  });
  marks.forEach((mark, index) => {
    const { piece, first } = mark;
    if (first === null) {
      dropPieceAttrs(piece);
      return;
    }
    writeAttr(piece, FIRST_ATTR, first);
    writeAttr(piece, 'role', 'button');
    writeAttr(piece, 'tabindex', '0');
    writeAttr(piece, 'aria-expanded', expanded);
    if (index === lastIndex) {
      writeAttr(piece, LAST_ATTR, '');
    } else {
      dropAttr(piece, LAST_ATTR);
    }
  });
  if (lastIndex === -1) {
    dropAttr(holder, OPEN_ATTR);
  }
}

export function setOpen(holder: HTMLElement, open: boolean): void {
  if (open) {
    writeAttr(holder, OPEN_ATTR, '');
  } else {
    dropAttr(holder, OPEN_ATTR);
  }
  const expanded = open ? 'true' : 'false';
  for (const piece of holder.querySelectorAll(PIECE_SELECTOR)) {
    writeAttr(piece, 'aria-expanded', expanded);
  }
}

export function markedPieceFrom(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Node)) {
    return null;
  }
  const start = target instanceof Element ? target : target.parentElement;
  if (start === null) {
    return null;
  }
  const piece = start.closest(PIECE_SELECTOR);
  return piece instanceof HTMLElement ? piece : null;
}

export function isLastMarked(piece: HTMLElement): boolean {
  return piece.hasAttribute(LAST_ATTR);
}

export function clearAll(doc: Document): void {
  for (const piece of doc.querySelectorAll(`[${FIRST_ATTR}], [${LAST_ATTR}]`)) {
    dropPieceAttrs(piece);
  }
  for (const holder of doc.querySelectorAll(`[${OPEN_ATTR}]`)) {
    dropAttr(holder, OPEN_ATTR);
  }
  setRoot(doc.documentElement, false, null);
}
