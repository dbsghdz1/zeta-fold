import { describe, expect, it } from 'vitest';
import { shortcutText } from './shortcut-text';

describe('shortcutText', () => {
  it('단축키가 있으면 그 값을 넣은 문장을 돌려준다', () => {
    expect(shortcutText('Alt+Shift+F')).toBe('단축키 Alt+Shift+F로도 켜고 끌 수 있어요.');
  });

  it('빈 문자열이면 정하는 방법을 알려 준다', () => {
    expect(shortcutText('')).toBe(
      '단축키가 정해지지 않았어요. chrome://extensions/shortcuts에서 정할 수 있어요.',
    );
  });

  it('undefined이면 정하는 방법을 알려 준다', () => {
    expect(shortcutText(undefined)).toBe(
      '단축키가 정해지지 않았어요. chrome://extensions/shortcuts에서 정할 수 있어요.',
    );
  });

  it('맥의 기호 문자열도 그대로 넣는다', () => {
    expect(shortcutText('⌥⇧F')).toBe('단축키 ⌥⇧F로도 켜고 끌 수 있어요.');
  });
});
