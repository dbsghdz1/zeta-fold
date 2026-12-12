import { beforeEach, describe, expect, it } from 'vitest';
import { findPieces, holderOf } from '../zeta/chat-dom';
import { CHAT_HTML } from '../zeta/chat-fixture';
import {
  clearAll,
  firstMarkedIn,
  isLastMarked,
  isOpen,
  markRoot,
  markedPieceFrom,
  setOpen,
  syncHolder,
  unmarkRoot,
  type PieceMark,
} from './marks';

const METRICS = { fontSize: '14px', lineHeight: '18.2px' };

function holders(): Map<HTMLElement, HTMLElement[]> {
  const map = new Map<HTMLElement, HTMLElement[]>();
  for (const piece of findPieces(document)) {
    const holder = holderOf(piece);
    if (holder === null) {
      continue;
    }
    map.set(holder, [...(map.get(holder) ?? []), piece]);
  }
  return map;
}

function markAll(first: string | null = '첫 문장.'): void {
  for (const [holder, pieces] of holders()) {
    syncHolder(
      holder,
      pieces.map((piece) => ({ piece, first })),
    );
  }
}

function textNodes(): string[] {
  const walker = document.createTreeWalker(document, NodeFilter.SHOW_TEXT);
  const texts: string[] = [];
  while (walker.nextNode()) {
    texts.push(walker.currentNode.nodeValue ?? '');
  }
  return texts;
}

function extensionAttributes(): number {
  let count = 0;
  for (const element of document.querySelectorAll('*')) {
    for (const name of element.getAttributeNames()) {
      if (name.startsWith('data-zf-') || name === 'tabindex') {
        count += 1;
      }
    }
  }
  return count;
}

function twoPieceHolder(): { holder: HTMLElement; pieces: HTMLElement[] } {
  for (const [holder, pieces] of holders()) {
    if (pieces.length === 2) {
      return { holder, pieces };
    }
  }
  throw new Error('조각이 둘인 말풍선이 없다');
}

beforeEach(() => {
  document.body.innerHTML = CHAT_HTML;
  document.documentElement.removeAttribute('style');
  document.documentElement.removeAttribute('data-zf-on');
});

describe('markRoot와 unmarkRoot', () => {
  it('켜면 속성과 두 변수를 붙인다', () => {
    markRoot(document.documentElement, METRICS);
    expect(document.documentElement.hasAttribute('data-zf-on')).toBe(true);
    expect(document.documentElement.style.getPropertyValue('--zf-font-size')).toBe('14px');
    expect(document.documentElement.style.getPropertyValue('--zf-line-height')).toBe('18.2px');
  });

  it('metrics가 null이면 변수를 그대로 둔다', () => {
    markRoot(document.documentElement, METRICS);
    markRoot(document.documentElement, null);
    expect(document.documentElement.style.getPropertyValue('--zf-font-size')).toBe('14px');
  });

  it('끄면 속성과 두 변수를 뗀다', () => {
    markRoot(document.documentElement, METRICS);
    unmarkRoot(document.documentElement);
    expect(document.documentElement.hasAttribute('data-zf-on')).toBe(false);
    expect(document.documentElement.style.getPropertyValue('--zf-font-size')).toBe('');
    expect(document.documentElement.style.getPropertyValue('--zf-line-height')).toBe('');
  });

  it('같은 값으로 다시 부르면 html을 다시 쓰지 않는다', () => {
    markRoot(document.documentElement, METRICS);
    const observer = new MutationObserver(() => {});
    observer.observe(document.documentElement, { attributes: true });
    markRoot(document.documentElement, METRICS);
    expect(observer.takeRecords()).toHaveLength(0);
    observer.disconnect();
  });
});

describe('syncHolder', () => {
  it('first가 문자열인 조각에 접기 속성을 붙인다', () => {
    markAll();
    const piece = findPieces(document)[1] as HTMLElement;
    expect(piece.getAttribute('data-zf-first')).toBe('첫 문장.');
    expect(piece.getAttribute('tabindex')).toBe('0');
  });

  it('말풍선 안에서 마지막 조각에만 data-zf-last를 붙인다', () => {
    markAll();
    const { pieces } = twoPieceHolder();
    expect(pieces[0]?.hasAttribute('data-zf-last')).toBe(false);
    expect(pieces[1]?.hasAttribute('data-zf-last')).toBe(true);
    expect(document.querySelectorAll('[data-zf-last]')).toHaveLength(holders().size);
  });

  it('마지막 조각이 접을 수 없게 되면 표시가 앞 조각으로 옮겨 간다', () => {
    markAll();
    const { holder, pieces } = twoPieceHolder();
    const [a, b] = pieces as [HTMLElement, HTMLElement];
    syncHolder(holder, [
      { piece: a, first: '첫 문장.' },
      { piece: b, first: null },
    ]);
    expect(a.hasAttribute('data-zf-last')).toBe(true);
    expect(b.hasAttribute('data-zf-last')).toBe(false);
    expect(b.hasAttribute('data-zf-first')).toBe(false);
  });

  it('first가 null로 바뀐 조각에서 붙인 속성을 모두 뗀다', () => {
    markAll();
    const { holder, pieces } = twoPieceHolder();
    const marks: PieceMark[] = pieces.map((piece) => ({ piece, first: null }));
    syncHolder(holder, marks);
    for (const piece of pieces) {
      expect(piece.getAttributeNames().some((name) => name.startsWith('data-zf-'))).toBe(false);
      expect(piece.hasAttribute('tabindex')).toBe(false);
    }
  });

  it('접을 수 있는 조각이 없으면 data-zf-open도 뗀다', () => {
    markAll();
    const { holder, pieces } = twoPieceHolder();
    setOpen(holder, true);
    syncHolder(
      holder,
      pieces.map((piece) => ({ piece, first: null })),
    );
    expect(holder.hasAttribute('data-zf-open')).toBe(false);
  });

  it('제타의 메시지 메뉴를 막는 role을 붙이지 않는다', () => {
    markAll();
    expect(document.querySelectorAll('[role]').length).toBe(0);
    expect(document.querySelectorAll('[aria-expanded]').length).toBe(0);
  });

  it('펼쳐진 말풍선에 다시 맞춰도 펼친 채로 둔다', () => {
    const { holder, pieces } = twoPieceHolder();
    setOpen(holder, true);
    syncHolder(
      holder,
      pieces.map((piece) => ({ piece, first: '첫 문장.' })),
    );
    expect(isOpen(holder)).toBe(true);
  });

  it('같은 입력으로 다시 불러도 속성 변화가 없다', () => {
    markAll();
    const observer = new MutationObserver(() => undefined);
    observer.observe(document, { attributes: true, subtree: true });
    markAll();
    expect(observer.takeRecords()).toHaveLength(0);
    observer.disconnect();
  });

  it('붙이는 동안 요소 수와 글자 노드가 그대로다', () => {
    const elementsBefore = document.querySelectorAll('*').length;
    const textsBefore = textNodes();
    markRoot(document.documentElement, METRICS);
    markAll();
    const { holder } = twoPieceHolder();
    setOpen(holder, true);
    setOpen(holder, false);
    expect(document.querySelectorAll('*').length).toBe(elementsBefore);
    expect(textNodes()).toEqual(textsBefore);
  });
});

describe('setOpen과 isOpen', () => {
  it('펼치면 data-zf-open을 붙인다', () => {
    markAll();
    const { holder } = twoPieceHolder();
    setOpen(holder, true);
    expect(isOpen(holder)).toBe(true);
    expect(holder.hasAttribute('data-zf-open')).toBe(true);
  });

  it('접으면 data-zf-open을 뗀다', () => {
    markAll();
    const { holder } = twoPieceHolder();
    setOpen(holder, true);
    setOpen(holder, false);
    expect(isOpen(holder)).toBe(false);
    expect(holder.hasAttribute('data-zf-open')).toBe(false);
  });

  it('다른 말풍선의 조각은 건드리지 않는다', () => {
    markAll();
    const { holder } = twoPieceHolder();
    setOpen(holder, true);
    const others = [...document.querySelectorAll('[data-zf-first]')].filter(
      (piece) => !holder.contains(piece),
    );
    expect(others.length).toBeGreaterThan(0);
    expect(document.querySelectorAll('[data-zf-open]').length).toBe(1);
  });

  it('같은 값으로 다시 불러도 속성 변화가 없다', () => {
    markAll();
    const { holder } = twoPieceHolder();
    setOpen(holder, true);
    const observer = new MutationObserver(() => undefined);
    observer.observe(document, { attributes: true, subtree: true });
    setOpen(holder, true);
    expect(observer.takeRecords()).toHaveLength(0);
    observer.disconnect();
  });
});

describe('markedPieceFrom', () => {
  it('표시된 조각 자신에서 그 조각을 돌려준다', () => {
    markAll();
    const piece = findPieces(document)[0] as HTMLElement;
    expect(markedPieceFrom(piece)).toBe(piece);
  });

  it('안쪽 요소에서 가장 가까운 표시된 조각을 돌려준다', () => {
    markAll();
    const piece = findPieces(document)[0] as HTMLElement;
    const inner = document.createElement('b');
    piece.appendChild(inner);
    expect(markedPieceFrom(inner)).toBe(piece);
  });

  it('글자 노드에서는 부모 요소에서 찾는다', () => {
    markAll();
    const piece = findPieces(document)[0] as HTMLElement;
    expect(markedPieceFrom(piece.firstChild)).toBe(piece);
  });

  it('표시되지 않은 요소와 null에서는 null이다', () => {
    markAll();
    const paragraph = document.querySelector('.bg-gray-sub1 p:nth-child(2)');
    expect(markedPieceFrom(paragraph)).toBeNull();
    expect(markedPieceFrom(null)).toBeNull();
  });

  it('내 메시지의 em은 표시되지 않았으므로 null이다', () => {
    markAll();
    const mine = document.querySelector('.bg-bubble-user em');
    expect(markedPieceFrom(mine)).toBeNull();
  });
});

describe('isLastMarked', () => {
  it('data-zf-last가 있는 조각만 참이다', () => {
    markAll();
    const { pieces } = twoPieceHolder();
    expect(isLastMarked(pieces[0] as HTMLElement)).toBe(false);
    expect(isLastMarked(pieces[1] as HTMLElement)).toBe(true);
  });
});

describe('firstMarkedIn', () => {
  it('말풍선 안에서 문서 순서로 첫 표시된 조각을 돌려준다', () => {
    markAll();
    const { holder, pieces } = twoPieceHolder();
    expect(firstMarkedIn(holder)).toBe(pieces[0]);
  });

  it('표시된 조각이 없으면 null이다', () => {
    expect(firstMarkedIn(twoPieceHolder().holder)).toBeNull();
  });

  it('앞 조각에 표시가 없으면 그다음 표시된 조각을 돌려준다', () => {
    const { holder, pieces } = twoPieceHolder();
    syncHolder(holder, [
      { piece: pieces[0] as HTMLElement, first: null },
      { piece: pieces[1] as HTMLElement, first: '첫 문장.' },
    ]);
    expect(firstMarkedIn(holder)).toBe(pieces[1]);
  });
});

describe('clearAll', () => {
  it('붙인 속성과 변수를 모두 뗀다', () => {
    markRoot(document.documentElement, METRICS);
    markAll();
    setOpen(twoPieceHolder().holder, true);
    expect(extensionAttributes()).toBeGreaterThan(0);
    clearAll(document);
    expect(extensionAttributes()).toBe(0);
    const style = document.documentElement.getAttribute('style') ?? '';
    expect(style).not.toContain('--zf-');
  });

  it('뗀 뒤에 요소 수와 글자 노드가 처음과 같다', () => {
    const elementsBefore = document.querySelectorAll('*').length;
    const textsBefore = textNodes();
    markRoot(document.documentElement, METRICS);
    markAll();
    clearAll(document);
    expect(document.querySelectorAll('*').length).toBe(elementsBefore);
    expect(textNodes()).toEqual(textsBefore);
  });
});
