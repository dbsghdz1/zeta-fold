import { describe, expect, it } from 'vitest';
import {
  distanceFromCenter,
  isOnRefold,
  pieceLineTop,
  scrollCorrection,
  type Box,
  type Point,
} from './geometry';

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

describe('pieceLineTop', () => {
  const ASCENT = 14;
  const folded = { holderTop: 100, firstPieceTop: 120, pieceTop: 180 };

  function lineTop(tops: { holderTop: number; firstPieceTop: number; pieceTop: number }): number {
    return pieceLineTop(tops.holderTop, tops.firstPieceTop, tops.pieceTop);
  }

  it('펼치면 위의 조각이 늘어난 높이만큼만 커진다', () => {
    const grownAbove = 40;
    const opened = {
      holderTop: 100,
      firstPieceTop: folded.firstPieceTop - ASCENT,
      pieceTop: folded.pieceTop + grownAbove - ASCENT,
    };
    expect(lineTop(opened) - lineTop(folded)).toBe(grownAbove);
  });

  it('접힌 상자가 기준선에 놓이고 펼친 상자가 글자 위쪽에서 시작하는 차이는 값에 들지 않는다', () => {
    const opened = {
      holderTop: 100,
      firstPieceTop: folded.firstPieceTop - ASCENT,
      pieceTop: folded.pieceTop - ASCENT,
    };
    expect(lineTop(opened)).toBe(lineTop(folded));
  });

  it('누른 조각이 첫 조각이면 말풍선의 위쪽과 같다', () => {
    expect(pieceLineTop(100, 120, 120)).toBe(100);
    expect(pieceLineTop(100, 106, 106)).toBe(100);
  });

  it('말풍선이 스크롤로 움직이면 같은 만큼 움직인다', () => {
    const scrolled = { holderTop: 70, firstPieceTop: 90, pieceTop: 150 };
    expect(lineTop(scrolled) - lineTop(folded)).toBe(-30);
  });
});

describe('distanceFromCenter', () => {
  const view: Box = { left: 0, top: 0, right: 768, bottom: 800 };

  function across(top: number, bottom: number): Box {
    return { left: 46, top, right: 552, bottom };
  }

  it('가운데에 걸친 상자는 0이다', () => {
    expect(distanceFromCenter(across(300, 500), view)).toBe(0);
  });

  it('상자의 가운데와 화면 가운데 사이의 세로 거리다', () => {
    expect(distanceFromCenter(across(100, 200), view)).toBe(250);
    expect(distanceFromCenter(across(600, 700), view)).toBe(250);
  });

  it('화면 위로 나간 상자는 Infinity다', () => {
    expect(distanceFromCenter(across(-200, -10), view)).toBe(Infinity);
  });

  it('화면 아래로 나간 상자는 Infinity다', () => {
    expect(distanceFromCenter(across(810, 900), view)).toBe(Infinity);
  });

  it('일부만 화면에 걸친 상자는 거리를 돌려준다', () => {
    expect(distanceFromCenter(across(-100, 100), view)).toBe(400);
  });

  it('화면이 0에서 시작하지 않아도 같은 방식이다', () => {
    const lowerView: Box = { left: 0, top: 100, right: 768, bottom: 500 };
    expect(distanceFromCenter(across(150, 250), lowerView)).toBe(100);
  });

  it('세로로는 가운데에 있어도 왼쪽 밖에 놓인 상자는 Infinity다', () => {
    expect(distanceFromCenter({ left: -722, top: 300, right: -216, bottom: 500 }, view)).toBe(Infinity);
  });

  it('오른쪽 밖에 놓인 상자도 Infinity다', () => {
    expect(distanceFromCenter({ left: 814, top: 300, right: 1320, bottom: 500 }, view)).toBe(Infinity);
  });

  it('옆으로 일부만 걸친 상자는 거리를 돌려준다', () => {
    expect(distanceFromCenter({ left: -100, top: 300, right: 200, bottom: 500 }, view)).toBe(0);
  });
});
