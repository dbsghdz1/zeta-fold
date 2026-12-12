import { describe, expect, it } from 'vitest';
import { isOnRefold, scrollCorrection, type Box, type Point } from './geometry';

const piece: Box = { left: 0, top: 0, right: 200, bottom: 100 };
const lastTextLine: Box = { left: 0, top: 60, right: 120, bottom: 80 };

function at(x: number, y: number): Point {
  return { x, y };
}

describe('isOnRefold', () => {
  it('마지막 줄의 글자 위는 거짓이다', () => {
    expect(isOnRefold(at(60, 70), lastTextLine, piece)).toBe(false);
  });

  it('앞쪽 줄의 글자 위는 거짓이다', () => {
    expect(isOnRefold(at(60, 20), lastTextLine, piece)).toBe(false);
  });

  it('앞쪽 줄의 오른쪽 빈 곳은 거짓이다', () => {
    expect(isOnRefold(at(180, 20), lastTextLine, piece)).toBe(false);
  });

  it('같은 줄에서 글자 오른쪽은 참이다', () => {
    expect(isOnRefold(at(150, 70), lastTextLine, piece)).toBe(true);
  });

  it('다음 줄로 넘어간 표시 위는 참이다', () => {
    expect(isOnRefold(at(10, 90), lastTextLine, piece)).toBe(true);
  });

  it('상자 왼쪽 밖은 거짓이다', () => {
    expect(isOnRefold(at(-1, 90), lastTextLine, piece)).toBe(false);
  });

  it('상자 오른쪽 밖은 거짓이다', () => {
    expect(isOnRefold(at(201, 70), lastTextLine, piece)).toBe(false);
  });

  it('상자 위쪽 밖은 거짓이다', () => {
    expect(isOnRefold(at(150, -1), lastTextLine, piece)).toBe(false);
  });

  it('상자 아래쪽 밖은 거짓이다', () => {
    expect(isOnRefold(at(10, 101), lastTextLine, piece)).toBe(false);
  });

  it('마지막 줄의 오른쪽 끝선 위는 거짓이다', () => {
    expect(isOnRefold(at(120, 70), lastTextLine, piece)).toBe(false);
  });

  it('마지막 줄의 오른쪽 끝선에서 조금 오른쪽은 참이다', () => {
    expect(isOnRefold(at(121, 70), lastTextLine, piece)).toBe(true);
  });

  it('마지막 줄의 위쪽 경계에서 오른쪽은 참이다', () => {
    expect(isOnRefold(at(150, 60), lastTextLine, piece)).toBe(true);
  });

  it('마지막 줄의 아래쪽 경계에서 오른쪽은 참이다', () => {
    expect(isOnRefold(at(150, 80), lastTextLine, piece)).toBe(true);
  });

  it('마지막 줄의 아래쪽 경계에서 글자 위는 거짓이다', () => {
    expect(isOnRefold(at(50, 80), lastTextLine, piece)).toBe(false);
  });

  it('마지막 줄 바로 아래는 참이다', () => {
    expect(isOnRefold(at(50, 80.5), lastTextLine, piece)).toBe(true);
  });

  it('상자의 오른쪽 아래 모서리는 참이다', () => {
    expect(isOnRefold(at(200, 100), lastTextLine, piece)).toBe(true);
  });

  it('상자의 왼쪽 아래 모서리는 참이다', () => {
    expect(isOnRefold(at(0, 100), lastTextLine, piece)).toBe(true);
  });
});

describe('scrollCorrection', () => {
  it('아래로 움직였으면 양수다', () => {
    expect(scrollCorrection(100, 130)).toBe(30);
  });

  it('위로 움직였으면 음수다', () => {
    expect(scrollCorrection(100, 70)).toBe(-30);
  });

  it('그대로면 0이다', () => {
    expect(scrollCorrection(100, 100)).toBe(0);
  });

  it('NaN이면 0이다', () => {
    expect(scrollCorrection(Number.NaN, 100)).toBe(0);
    expect(scrollCorrection(100, Number.NaN)).toBe(0);
  });

  it('Infinity이면 0이다', () => {
    expect(scrollCorrection(Number.POSITIVE_INFINITY, 100)).toBe(0);
    expect(scrollCorrection(100, Number.NEGATIVE_INFINITY)).toBe(0);
  });
});
