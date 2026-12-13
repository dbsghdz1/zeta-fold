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

export function pieceLineTop(holderTop: number, firstPieceTop: number, pieceTop: number): number {
  return holderTop + (pieceTop - firstPieceTop);
}

export function distanceFromCenter(box: Box, view: Box): number {
  const outsideVertically = box.bottom < view.top || box.top > view.bottom;
  const outsideHorizontally = box.right <= view.left || box.left >= view.right;
  if (outsideVertically || outsideHorizontally) {
    return Infinity;
  }
  return Math.abs((box.top + box.bottom) / 2 - (view.top + view.bottom) / 2);
}
