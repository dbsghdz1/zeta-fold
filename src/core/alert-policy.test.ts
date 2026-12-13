import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type Settings } from '../shared/contracts';
import { formatAlert, formatDuration, shouldAlert } from './alert-policy';

const ON: Settings = { ...DEFAULT_SETTINGS, alertEnabled: true, alertShowsRoomTitle: true };
const OFF: Settings = { ...ON, alertEnabled: false };
const NO_ROOM_TITLE: Settings = { ...ON, alertShowsRoomTitle: false };

describe('shouldAlert', () => {
  it('AC-3 탭이 보이고 포커스가 있으면 알리지 않는다', () => {
    expect(shouldAlert({ visible: true, focused: true }, ON)).toBe(false);
  });

  it('AC-1 다른 탭을 보고 있으면 알린다', () => {
    expect(shouldAlert({ visible: false, focused: false }, ON)).toBe(true);
  });

  it('창은 보이지만 다른 앱을 쓰고 있으면 알린다', () => {
    expect(shouldAlert({ visible: true, focused: false }, ON)).toBe(true);
  });

  it('탭이 가려져 있으면 포커스 값과 상관없이 알린다', () => {
    expect(shouldAlert({ visible: false, focused: true }, ON)).toBe(true);
  });

  it('AC-7 알림을 껐으면 보고 있지 않아도 알리지 않는다', () => {
    expect(shouldAlert({ visible: false, focused: false }, OFF)).toBe(false);
    expect(shouldAlert({ visible: true, focused: false }, OFF)).toBe(false);
  });

  it('지문 접기가 켜져 있는지는 상관없다', () => {
    expect(shouldAlert({ visible: false, focused: false }, { ...ON, foldEnabled: true })).toBe(true);
    expect(shouldAlert({ visible: false, focused: false }, { ...OFF, foldEnabled: true })).toBe(false);
  });
});

describe('formatDuration', () => {
  it('초로 반올림한다', () => {
    expect(formatDuration(31419)).toBe('31초');
    expect(formatDuration(31500)).toBe('32초');
  });

  it('1초보다 짧아도 1초라고 쓴다', () => {
    expect(formatDuration(0)).toBe('1초');
    expect(formatDuration(300)).toBe('1초');
  });

  it('60초부터는 분과 초로 쓴다', () => {
    expect(formatDuration(59499)).toBe('59초');
    expect(formatDuration(59500)).toBe('1분');
    expect(formatDuration(72000)).toBe('1분 12초');
    expect(formatDuration(120000)).toBe('2분');
  });
});

describe('formatAlert', () => {
  it('AC-1 제목은 답변이 끝났어요이고 본문에 방 제목과 걸린 시간이 있다', () => {
    expect(formatAlert('동아리방', 31419, ON)).toEqual({
      title: '답변이 끝났어요',
      message: '동아리방, 31초 걸렸어요',
    });
  });

  it('AC-8 방 제목 표시를 껐으면 걸린 시간만 있다', () => {
    expect(formatAlert('동아리방', 31419, NO_ROOM_TITLE)).toEqual({
      title: '답변이 끝났어요',
      message: '31초 걸렸어요',
    });
  });

  it('방 제목을 읽지 못했으면 걸린 시간만 있다', () => {
    expect(formatAlert(null, 52000, ON).message).toBe('52초 걸렸어요');
  });

  it('걸린 시간을 모르면 방 제목만 있다', () => {
    expect(formatAlert('동아리방', null, ON).message).toBe('동아리방');
  });

  it('둘 다 없으면 본문이 비지 않게 안내를 넣는다', () => {
    expect(formatAlert(null, null, ON).message).toBe('제타 탭에서 확인해 보세요');
    expect(formatAlert('동아리방', null, NO_ROOM_TITLE).message).toBe('제타 탭에서 확인해 보세요');
  });

  it('방 제목 앞뒤의 빈칸을 떼고, 빈 제목은 없는 것으로 본다', () => {
    expect(formatAlert('  동아리방  ', 31000, ON).message).toBe('동아리방, 31초 걸렸어요');
    expect(formatAlert('   ', 31000, ON).message).toBe('31초 걸렸어요');
  });

  it('방 제목이 30자를 넘으면 자르고 말줄임표를 붙인다', () => {
    const long = '가'.repeat(31);
    expect(formatAlert(long, 31000, ON).message).toBe(`${'가'.repeat(30)}…, 31초 걸렸어요`);
    expect(formatAlert('가'.repeat(30), 31000, ON).message).toBe(`${'가'.repeat(30)}, 31초 걸렸어요`);
  });

  it('그림 글자를 반으로 자르지 않는다', () => {
    const long = '😀'.repeat(31);
    expect(formatAlert(long, null, ON).message).toBe(`${'😀'.repeat(30)}…`);
  });
});
