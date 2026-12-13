import { describe, expect, it } from 'vitest';
import { readRoomTitle } from './page-dom';

function page(html: string): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = html;
  return root;
}

describe('readRoomTitle', () => {
  it('헤더의 방 제목 버튼에서 글자를 읽는다', () => {
    const root = page(
      '<header><button aria-label="Go back"></button><button aria-label="Open plot profile"><span>동아리방</span></button></header>',
    );
    expect(readRoomTitle(root)).toBe('동아리방');
  });

  it('줄바꿈과 여러 빈칸을 한 칸으로 줄인다', () => {
    const root = page('<button aria-label="Open plot profile">\n  동아리방\n  <span>이야기</span> </button>');
    expect(readRoomTitle(root)).toBe('동아리방 이야기');
  });

  it('버튼이 없으면 null이다', () => {
    expect(readRoomTitle(page('<button aria-label="Go back">뒤로</button>'))).toBeNull();
  });

  it('버튼에 글자가 없으면 null이다', () => {
    expect(readRoomTitle(page('<button aria-label="Open plot profile"><svg></svg></button>'))).toBeNull();
  });
});
