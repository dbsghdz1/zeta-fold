const FIRST_SENTENCE = /^.*?[.!?…]+(?=\s|$)/s;

export function firstSentence(text: string): string {
  const match = FIRST_SENTENCE.exec(text);
  return match ? match[0] : text;
}

export type PieceFold = { kind: 'keep' } | { kind: 'fold'; first: string };

export function foldPiece(text: string): PieceFold {
  const first = firstSentence(text);
  if (text.slice(first.length).trim() === '') {
    return { kind: 'keep' };
  }
  return { kind: 'fold', first: first.trim() };
}
