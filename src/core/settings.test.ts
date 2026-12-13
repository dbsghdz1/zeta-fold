import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type Settings } from '../shared/contracts';
import { parseSettings, toggleFold } from './settings';

describe('parseSettings', () => {
  it('값 셋을 모두 가진 객체를 그대로 읽는다', () => {
    const stored: Settings = { foldEnabled: true, alertEnabled: false, alertShowsRoomTitle: false };
    expect(parseSettings(stored)).toEqual(stored);
  });

  it('001에서 저장된 값은 접기 값을 지키고 알림 값만 기본값을 받는다', () => {
    expect(parseSettings({ foldEnabled: true })).toEqual({
      foldEnabled: true,
      alertEnabled: true,
      alertShowsRoomTitle: true,
    });
  });

  it('알림 값만 있으면 접기는 기본값이다', () => {
    expect(parseSettings({ alertEnabled: false })).toEqual({
      foldEnabled: false,
      alertEnabled: false,
      alertShowsRoomTitle: true,
    });
  });

  it('모르는 필드는 버린다', () => {
    expect(parseSettings({ foldEnabled: true, extra: 1 })).toEqual({
      ...DEFAULT_SETTINGS,
      foldEnabled: true,
    });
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

  it('타입이 다른 값은 그 값만 기본값으로 바뀐다', () => {
    expect(parseSettings({ foldEnabled: 'true', alertEnabled: false })).toEqual({
      foldEnabled: false,
      alertEnabled: false,
      alertShowsRoomTitle: true,
    });
    expect(parseSettings({ foldEnabled: true, alertEnabled: 0, alertShowsRoomTitle: null })).toEqual({
      foldEnabled: true,
      alertEnabled: true,
      alertShowsRoomTitle: true,
    });
  });

  it('처음 설치하면 접기는 꺼져 있고 알림은 켜져 있다', () => {
    expect(DEFAULT_SETTINGS).toEqual({ foldEnabled: false, alertEnabled: true, alertShowsRoomTitle: true });
  });

  it('기본값은 새 객체로 돌려준다', () => {
    const result = parseSettings(undefined);
    expect(result).not.toBe(DEFAULT_SETTINGS);
  });
});

describe('toggleFold', () => {
  it('꺼진 것을 켠다', () => {
    expect(toggleFold({ ...DEFAULT_SETTINGS, foldEnabled: false }).foldEnabled).toBe(true);
  });

  it('켜진 것을 끈다', () => {
    expect(toggleFold({ ...DEFAULT_SETTINGS, foldEnabled: true }).foldEnabled).toBe(false);
  });

  it('알림 값은 건드리지 않는다', () => {
    const input: Settings = { foldEnabled: false, alertEnabled: false, alertShowsRoomTitle: false };
    expect(toggleFold(input)).toEqual({ foldEnabled: true, alertEnabled: false, alertShowsRoomTitle: false });
  });

  it('입력을 바꾸지 않고 새 객체를 돌려준다', () => {
    const input: Settings = { ...DEFAULT_SETTINGS };
    const result = toggleFold(input);
    expect(input).toEqual(DEFAULT_SETTINGS);
    expect(result).not.toBe(input);
  });
});
