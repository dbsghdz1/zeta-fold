const COMPLETED_STATUS = 200;

export function replyCompleted(statusCode: number): boolean {
  return statusCode === COMPLETED_STATUS;
}

export function elapsedMs(startedAt: number | undefined, endedAt: number): number | null {
  if (startedAt === undefined || !Number.isFinite(startedAt) || !Number.isFinite(endedAt)) {
    return null;
  }
  const elapsed = endedAt - startedAt;
  return elapsed >= 0 ? elapsed : null;
}
