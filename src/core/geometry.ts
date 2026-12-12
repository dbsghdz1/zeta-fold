export interface Point {
  x: number;
  y: number;
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function isOnRefold(point: Point, lastTextLine: Box, piece: Box): boolean {
  const inPiece =
    point.x >= piece.left &&
    point.x <= piece.right &&
    point.y >= piece.top &&
    point.y <= piece.bottom;
  if (!inPiece) {
    return false;
  }
  const besideLastLine =
    point.y >= lastTextLine.top &&
    point.y <= lastTextLine.bottom &&
    point.x > lastTextLine.right;
  const belowLastLine = point.y > lastTextLine.bottom;
  return besideLastLine || belowLastLine;
}

export function scrollCorrection(topBefore: number, topAfter: number): number {
  if (!Number.isFinite(topBefore) || !Number.isFinite(topAfter)) {
    return 0;
  }
  return topAfter - topBefore;
}
