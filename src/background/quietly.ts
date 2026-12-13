export function quietly(work: Promise<unknown>): void {
  work.catch((error: unknown) => {
    const name = error instanceof Error ? error.name : 'unknown';
    console.warn(`zeta-fold background: ${name}`);
  });
}
