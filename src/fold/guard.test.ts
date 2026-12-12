import { beforeEach, describe, expect, it } from 'vitest';
import { guarded, onGuardedFailure } from './guard';

let failures: unknown[] = [];

beforeEach(() => {
  failures = [];
  onGuardedFailure((error) => failures.push(error));
});

describe('guarded', () => {
  it('인자를 그대로 넘겨 부른다', () => {
    const seen: number[] = [];
    guarded((a: number, b: number) => seen.push(a + b))(1, 2);
    expect(seen).toEqual([3]);
    expect(failures).toEqual([]);
  });

  it('던진 오류를 밖으로 내보내지 않고 등록된 처리 함수에 넘긴다', () => {
    const error = new TypeError('실패');
    const run = guarded(() => {
      throw error;
    });
    expect(run).not.toThrow();
    expect(failures).toEqual([error]);
  });

  it('처리 함수를 바꾸면 그 뒤의 오류는 새 함수가 받는다', () => {
    const later: unknown[] = [];
    onGuardedFailure((error) => later.push(error));
    guarded(() => {
      throw new Error('나중');
    })();
    expect(failures).toEqual([]);
    expect(later).toHaveLength(1);
  });
});
