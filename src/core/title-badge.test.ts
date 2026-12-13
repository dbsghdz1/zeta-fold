import { describe, expect, it } from 'vitest';
import { addBadge, hasBadge, removeBadge } from './title-badge';

describe('addBadge', () => {
  it('AC-2 제목 앞에 표시를 붙인다', () => {
    expect(addBadge('제타')).toBe('● 답변 도착 | 제타');
  });

  it('두 번 붙여도 표시는 하나다', () => {
    expect(addBadge(addBadge('제타'))).toBe('● 답변 도착 | 제타');
  });

  it('빈 제목이면 표시만 남긴다', () => {
    expect(addBadge('')).toBe('● 답변 도착');
  });
});

describe('removeBadge', () => {
  it('AC-5 표시를 떼면 원래 제목이다', () => {
    expect(removeBadge('● 답변 도착 | 제타')).toBe('제타');
  });

  it('표시가 없으면 그대로 돌려준다', () => {
    expect(removeBadge('제타')).toBe('제타');
  });

  it('붙였다 떼면 어떤 제목이든 원래대로다', () => {
    for (const title of ['제타', '', '동아리방 | 제타', '● 다른 표시']) {
      expect(removeBadge(addBadge(title))).toBe(title);
    }
  });

  it('제목 가운데에 있는 같은 글자는 떼지 않는다', () => {
    expect(removeBadge('제타 ● 답변 도착 | 방')).toBe('제타 ● 답변 도착 | 방');
  });
});

describe('hasBadge', () => {
  it('표시가 붙었는지 안다', () => {
    expect(hasBadge('● 답변 도착 | 제타')).toBe(true);
    expect(hasBadge('● 답변 도착')).toBe(true);
    expect(hasBadge('제타')).toBe(false);
    expect(hasBadge('● 답변 도착했어요')).toBe(false);
  });
});
