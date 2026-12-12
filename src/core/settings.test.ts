import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../shared/contracts';
import { parseSettings, toggleFold } from './settings';

describe('parseSettings', () => {
  it('foldEnabled가 true인 객체를 그대로 읽는다', () => {
    expect(parseSettings({ foldEnabled: true })).toEqual({ foldEnabled: true });
  });

  it('foldEnabled가 false인 객체를 그대로 읽는다', () => {
    expect(parseSettings({ foldEnabled: false })).toEqual({ foldEnabled: false });
  });

  it('모르는 필드는 버린다', () => {
    expect(parseSettings({ foldEnabled: true, extra: 1 })).toEqual({ foldEnabled: true });
  });

  it('undefined와 null이면 기본값이다', () => {
    expect(parseSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
  });

  it('문자열, 숫자, 배열이면 기본값이다', () => {
    expect(parseSettings('foldEnabled')).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings(1)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings([true])).toEqual(DEFAULT_SETTINGS);
  });

  it('필드가 없으면 기본값이다', () => {
    expect(parseSettings({})).toEqual(DEFAULT_SETTINGS);
  });

  it('foldEnabled의 타입이 다르면 기본값이다', () => {
    expect(parseSettings({ foldEnabled: 'true' })).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ foldEnabled: 1 })).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ foldEnabled: null })).toEqual(DEFAULT_SETTINGS);
  });

  it('기본값은 새 객체로 돌려준다', () => {
    const result = parseSettings(undefined);
    expect(result).not.toBe(DEFAULT_SETTINGS);
  });
});

describe('toggleFold', () => {
  it('꺼진 것을 켠다', () => {
    expect(toggleFold({ foldEnabled: false })).toEqual({ foldEnabled: true });
  });

  it('켜진 것을 끈다', () => {
    expect(toggleFold({ foldEnabled: true })).toEqual({ foldEnabled: false });
  });

  it('입력을 바꾸지 않고 새 객체를 돌려준다', () => {
    const input = { foldEnabled: false };
    const result = toggleFold(input);
    expect(input).toEqual({ foldEnabled: false });
    expect(result).not.toBe(input);
  });
});
