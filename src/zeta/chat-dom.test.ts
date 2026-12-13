import { beforeEach, describe, expect, it } from 'vitest';
import { ZETA_ORIGIN } from '../shared/contracts';
import {
  findPieces,
  findScroller,
  findScrollerOffLatest,
  holderOf,
  isAtLatest,
  isZetaChatFrame,
} from './chat-dom';
import { CHAT_HTML } from './chat-fixture';

beforeEach(() => {
  document.body.innerHTML = CHAT_HTML;
});

describe('findPieces', () => {
  it('인물의 말풍선과 내레이션 블록의 지문 조각 5개를 문서 순서로 돌려준다', () => {
    const pieces = findPieces(document);
    expect(pieces).toHaveLength(5);
    expect(pieces[0]?.textContent).toContain('히터 돌아가는 소리');
    expect(pieces[1]?.textContent).toContain('서윤은 팔짱을 낀 채');
    expect(pieces[2]?.textContent).toContain('도현이 의자를');
    expect(pieces[3]?.textContent).toContain('그러고는 슬쩍');
    expect(pieces[4]?.textContent).toContain('하린은 구석 자리에서');
  });

  it('내 메시지 안의 em은 빠진다', () => {
    const texts = findPieces(document).map((piece) => piece.textContent ?? '');
    expect(texts.some((text) => text.includes('가방을 내려놓으며'))).toBe(false);
  });

  it('나오고 있는 말풍선에서는 조각을 찾지 않는다', () => {
    document.body.innerHTML =
      '<div class="self-start bg-gray-sub1 message-context-menu-trigger">' +
      '<div class="chat text-white">*고개를 든다. 잠깐 숨을 고른다.* 그래서, 다음은</div></div>';
    expect(findPieces(document)).toEqual([]);
  });

  it('메시지가 없는 문서에서는 빈 배열이다', () => {
    document.body.innerHTML = '<div><p><em>글</em></p></div>';
    expect(findPieces(document)).toEqual([]);
  });

  it('class 이름이 다른 문서에서는 빈 배열이다', () => {
    document.body.innerHTML = CHAT_HTML.replaceAll('message-context-menu-trigger', 'other-trigger');
    expect(findPieces(document)).toEqual([]);
  });

  it('내 메시지의 class 이름이 바뀌어도 내 메시지의 em은 돌려주지 않는다', () => {
    document.body.innerHTML = CHAT_HTML.replaceAll('bg-bubble-user', 'bg-bubble-me');
    const texts = findPieces(document).map((piece) => piece.textContent ?? '');
    expect(texts).toHaveLength(5);
    expect(texts.some((text) => text.includes('가방을 내려놓으며'))).toBe(false);
  });

  it('인물의 말풍선도 내레이션 블록도 아닌 메시지의 em은 돌려주지 않는다', () => {
    document.body.innerHTML =
      '<div class="overflow-y-auto"><div class="message-context-menu-trigger bg-notice">' +
      '<div class="chat"><p><em>안내하는 글이다. 문장이 둘이다.</em></p></div></div></div>';
    expect(findPieces(document)).toEqual([]);
  });

  it('인물의 말풍선 class 이름이 바뀌면 내레이션 블록의 조각만 남는다', () => {
    document.body.innerHTML = CHAT_HTML.replaceAll('self-start', 'self-left');
    const pieces = findPieces(document);
    expect(pieces).toHaveLength(1);
    expect(pieces[0]?.textContent).toContain('히터 돌아가는 소리');
  });
});

describe('holderOf', () => {
  it('조각이 든 메시지 요소를 돌려준다', () => {
    const [narration, , , , lone] = findPieces(document);
    expect(holderOf(narration as HTMLElement)?.classList.contains('bg-gray-main')).toBe(true);
    expect(holderOf(lone as HTMLElement)?.classList.contains('self-start')).toBe(true);
  });

  it('한 말풍선에 조각이 둘이면 같은 요소를 돌려준다', () => {
    const pieces = findPieces(document);
    const first = holderOf(pieces[2] as HTMLElement);
    expect(first).not.toBeNull();
    expect(holderOf(pieces[3] as HTMLElement)).toBe(first);
    expect(holderOf(pieces[1] as HTMLElement)).not.toBe(first);
  });

  it('내 메시지 안의 em에서는 null이다', () => {
    const mine = document.querySelector('.bg-bubble-user em');
    expect(mine).not.toBeNull();
    expect(holderOf(mine as Element)).toBeNull();
  });

  it('메시지 밖의 em에서는 null이다', () => {
    document.body.innerHTML = '<p><em>글</em></p>';
    expect(holderOf(document.querySelector('em') as Element)).toBeNull();
  });
});

describe('findScroller', () => {
  it('첫 메시지에서 올라가며 overflow-y-auto 요소를 찾는다', () => {
    const scroller = findScroller(document);
    expect(scroller).not.toBeNull();
    expect(scroller?.classList.contains('overflow-y-auto')).toBe(true);
    expect(scroller?.contains(findPieces(document)[0] as Element)).toBe(true);
  });

  it('메시지가 없으면 null이다', () => {
    document.body.innerHTML = '<div class="overflow-y-auto"></div>';
    expect(findScroller(document)).toBeNull();
  });

  it('스크롤 영역을 못 찾으면 null이다', () => {
    document.body.innerHTML = CHAT_HTML.replaceAll('overflow-y-auto', 'overflow-hidden');
    expect(findScroller(document)).toBeNull();
  });
});

describe('isAtLatest', () => {
  function scrollerAt(scrollTop: number): HTMLElement {
    const scroller = findScroller(document) as HTMLElement;
    scroller.scrollTop = scrollTop;
    return scroller;
  }

  it('스크롤 위치가 0이면 참이다', () => {
    expect(isAtLatest(scrollerAt(0))).toBe(true);
  });

  it('1px이 안 되게 떨어져 있어도 참이다', () => {
    expect(isAtLatest(scrollerAt(-0.5))).toBe(true);
  });

  it('위로 올려 음수가 되면 거짓이다', () => {
    expect(isAtLatest(scrollerAt(-300))).toBe(false);
  });
});

describe('findScrollerOffLatest', () => {
  it('가장 최근 메시지를 보고 있으면 null이다', () => {
    expect(findScrollerOffLatest(document)).toBeNull();
  });

  it('위로 올려 두었으면 스크롤 영역을 돌려준다', () => {
    const scroller = findScroller(document) as HTMLElement;
    scroller.scrollTop = -300;
    expect(findScrollerOffLatest(document)).toBe(scroller);
  });

  it('스크롤 영역을 못 찾으면 null이다', () => {
    document.body.innerHTML = '<p><em>글</em></p>';
    expect(findScrollerOffLatest(document)).toBeNull();
  });
});

describe('isZetaChatFrame', () => {
  it('가장 바깥 출처가 제타이면 참이다', () => {
    expect(isZetaChatFrame([ZETA_ORIGIN])).toBe(true);
  });

  it('가까운 부모가 따로 있어도 마지막이 제타이면 참이다', () => {
    expect(isZetaChatFrame(['https://frame.pingpong.ai', ZETA_ORIGIN])).toBe(true);
  });

  it('빈 배열이면 거짓이다', () => {
    expect(isZetaChatFrame([])).toBe(false);
  });

  it('다른 출처이면 거짓이다', () => {
    expect(isZetaChatFrame(['https://example.com'])).toBe(false);
  });

  it('제타가 가장 바깥이 아니면 거짓이다', () => {
    expect(isZetaChatFrame([ZETA_ORIGIN, 'https://example.com'])).toBe(false);
  });
});
