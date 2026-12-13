import { describe, expect, it } from 'vitest';
import { REPLY_REQUEST_PATTERNS, matchReplyRequest } from './reply-request';

const ROOM = 'https://api.zeta-ai.io/v1/rooms/11111111-2222-4333-8444-555555555555';

describe('matchReplyRequest', () => {
  it('보내기 주소를 알아본다', () => {
    expect(matchReplyRequest(`${ROOM}/messages/stream`, 'POST')).toBe('send');
  });

  it('재생성 주소를 알아본다', () => {
    expect(
      matchReplyRequest(`${ROOM}/messages/MESSAGE-1000000000001-AbCd/candidates/stream`, 'POST'),
    ).toBe('regenerate');
  });

  it('주소 뒤에 물음표로 붙은 값은 따지지 않는다', () => {
    expect(matchReplyRequest(`${ROOM}/messages/stream?locale=ko`, 'POST')).toBe('send');
  });

  it('방식의 대소문자를 가리지 않는다', () => {
    expect(matchReplyRequest(`${ROOM}/messages/stream`, 'post')).toBe('send');
  });

  it('POST가 아니면 답변 요청이 아니다', () => {
    expect(matchReplyRequest(`${ROOM}/messages/stream`, 'GET')).toBeNull();
    expect(matchReplyRequest(`${ROOM}/messages/stream`, 'OPTIONS')).toBeNull();
  });

  it('같은 방의 다른 주소는 답변 요청이 아니다', () => {
    expect(matchReplyRequest(`${ROOM}/messages`, 'POST')).toBeNull();
    expect(matchReplyRequest(`${ROOM}/messages/stream/extra`, 'POST')).toBeNull();
    expect(matchReplyRequest(`${ROOM}/messages/MESSAGE-1/candidates`, 'POST')).toBeNull();
    expect(matchReplyRequest(`${ROOM}/snapshots/stream`, 'POST')).toBeNull();
    expect(matchReplyRequest('https://api.zeta-ai.io/v2/rooms/r1/messages/stream', 'POST')).toBeNull();
  });

  it('방 ID가 비어 있으면 답변 요청이 아니다', () => {
    expect(matchReplyRequest('https://api.zeta-ai.io/v1/rooms//messages/stream', 'POST')).toBeNull();
  });

  it('다른 호스트는 답변 요청이 아니다', () => {
    expect(matchReplyRequest('https://zeta-ai.io/v1/rooms/r1/messages/stream', 'POST')).toBeNull();
    expect(matchReplyRequest('https://api.zeta-ai.io.evil.test/v1/rooms/r1/messages/stream', 'POST')).toBeNull();
    expect(matchReplyRequest('http://api.zeta-ai.io/v1/rooms/r1/messages/stream', 'POST')).toBeNull();
  });

  it('깨진 주소에도 오류를 던지지 않는다', () => {
    expect(matchReplyRequest('', 'POST')).toBeNull();
    expect(matchReplyRequest('not a url', 'POST')).toBeNull();
  });
});

describe('REPLY_REQUEST_PATTERNS', () => {
  it('제타 API의 방 주소만 듣는다', () => {
    expect(REPLY_REQUEST_PATTERNS).toEqual(['https://api.zeta-ai.io/v1/rooms/*']);
  });
});
