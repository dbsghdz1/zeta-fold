import { describe, expect, it } from 'vitest';
import {
  isReplySeen,
  parseAlertDecision,
  parsePendingReply,
  parseReplyEnded,
  pendingReplyKey,
  replyNotificationId,
  tabIdOfReplyNotification,
} from './messages';

describe('parseReplyEnded', () => {
  it('보내기와 재생성의 끝을 읽는다', () => {
    expect(parseReplyEnded({ type: 'reply-ended', kind: 'send', durationMs: 31000 })).toEqual({
      type: 'reply-ended',
      kind: 'send',
      durationMs: 31000,
    });
    expect(parseReplyEnded({ type: 'reply-ended', kind: 'regenerate', durationMs: null })).toEqual({
      type: 'reply-ended',
      kind: 'regenerate',
      durationMs: null,
    });
  });

  it('계약에 없는 값은 버린다', () => {
    expect(
      parseReplyEnded({ type: 'reply-ended', kind: 'send', durationMs: 1, text: '답변 글' }),
    ).toEqual({ type: 'reply-ended', kind: 'send', durationMs: 1 });
  });

  it('모양이 다르면 null이다', () => {
    expect(parseReplyEnded(undefined)).toBeNull();
    expect(parseReplyEnded('reply-ended')).toBeNull();
    expect(parseReplyEnded({ type: 'reply-seen' })).toBeNull();
    expect(parseReplyEnded({ type: 'reply-ended', kind: 'continue', durationMs: 1 })).toBeNull();
    expect(parseReplyEnded({ type: 'reply-ended', kind: 'send' })).toBeNull();
    expect(parseReplyEnded({ type: 'reply-ended', kind: 'send', durationMs: '31000' })).toBeNull();
    expect(parseReplyEnded({ type: 'reply-ended', kind: 'send', durationMs: -1 })).toBeNull();
  });
});

describe('isReplySeen', () => {
  it('돌아왔다는 메시지를 알아본다', () => {
    expect(isReplySeen({ type: 'reply-seen' })).toBe(true);
  });

  it('다른 값은 아니다', () => {
    expect(isReplySeen({ type: 'reply-ended' })).toBe(false);
    expect(isReplySeen(null)).toBe(false);
    expect(isReplySeen(['reply-seen'])).toBe(false);
  });
});

describe('parseAlertDecision', () => {
  it('알리기로 한 답을 읽는다', () => {
    expect(parseAlertDecision({ alert: true, roomTitle: '동아리방' })).toEqual({
      alert: true,
      roomTitle: '동아리방',
    });
  });

  it('방 제목이 없는 답을 읽는다', () => {
    expect(parseAlertDecision({ alert: false, roomTitle: null })).toEqual({
      alert: false,
      roomTitle: null,
    });
  });

  it('답이 없거나 모양이 다르면 null이다', () => {
    expect(parseAlertDecision(undefined)).toBeNull();
    expect(parseAlertDecision({ alert: 'yes', roomTitle: null })).toBeNull();
    expect(parseAlertDecision({ alert: true })).toBeNull();
    expect(parseAlertDecision({ alert: true, roomTitle: 5 })).toBeNull();
  });
});

describe('parsePendingReply', () => {
  it('적어 둔 시작을 읽는다', () => {
    expect(parsePendingReply({ kind: 'send', startedAt: 1765603200000.5 })).toEqual({
      kind: 'send',
      startedAt: 1765603200000.5,
    });
  });

  it('없거나 모양이 다르면 null이다', () => {
    expect(parsePendingReply(undefined)).toBeNull();
    expect(parsePendingReply({ kind: 'send' })).toBeNull();
    expect(parsePendingReply({ kind: 'other', startedAt: 1 })).toBeNull();
    expect(parsePendingReply({ kind: 'send', startedAt: Number.NaN })).toBeNull();
  });
});

describe('저장소 키와 알림 ID', () => {
  it('요청 ID로 저장소 키를 만든다', () => {
    expect(pendingReplyKey('4821')).toBe('reply:4821');
  });

  it('탭 번호로 알림 ID를 만들고 다시 탭 번호를 읽는다', () => {
    expect(replyNotificationId(371005233)).toBe('reply-done:371005233');
    expect(tabIdOfReplyNotification('reply-done:371005233')).toBe(371005233);
  });

  it('우리 알림이 아니면 null이다', () => {
    expect(tabIdOfReplyNotification('other:12')).toBeNull();
    expect(tabIdOfReplyNotification('reply-done:')).toBeNull();
    expect(tabIdOfReplyNotification('reply-done:12a')).toBeNull();
    expect(tabIdOfReplyNotification('reply-done:-1')).toBeNull();
  });
});
