import { describe, expect, it } from 'vitest';
import { elapsedMs, replyCompleted } from './reply-outcome';

describe('replyCompleted', () => {
  it('상태 200이면 끝난 것이다', () => {
    expect(replyCompleted(200)).toBe(true);
  });

  it('오류 응답은 끝난 것이 아니다', () => {
    expect(replyCompleted(429)).toBe(false);
    expect(replyCompleted(401)).toBe(false);
    expect(replyCompleted(500)).toBe(false);
  });

  it('200이 아닌 성공 응답도 끝난 것으로 보지 않는다', () => {
    expect(replyCompleted(204)).toBe(false);
    expect(replyCompleted(0)).toBe(false);
  });
});

describe('elapsedMs', () => {
  it('끝난 때에서 시작한 때를 뺀다', () => {
    expect(elapsedMs(1000, 32419)).toBe(31419);
  });

  it('시작한 때를 모르면 null이다', () => {
    expect(elapsedMs(undefined, 32419)).toBeNull();
  });

  it('숫자가 아닌 값이면 null이다', () => {
    expect(elapsedMs(Number.NaN, 32419)).toBeNull();
    expect(elapsedMs(1000, Number.POSITIVE_INFINITY)).toBeNull();
  });

  it('끝이 시작보다 앞서면 null이다', () => {
    expect(elapsedMs(2000, 1000)).toBeNull();
  });

  it('같은 때면 0이다', () => {
    expect(elapsedMs(1000, 1000)).toBe(0);
  });
});
