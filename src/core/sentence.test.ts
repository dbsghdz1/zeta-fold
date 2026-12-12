import { describe, expect, it } from 'vitest';
import { firstSentence, foldPiece } from './sentence';

describe('firstSentence', () => {
  it('문장이 둘이면 첫 문장만 돌려준다', () => {
    expect(firstSentence('창문을 닫았다. 방이 조용해졌다.')).toBe('창문을 닫았다.');
  });

  it('문장이 셋이어도 첫 문장만 돌려준다', () => {
    expect(firstSentence('불을 켰다. 책상에 앉았다. 편지를 펼쳤다.')).toBe('불을 켰다.');
  });

  it('문장이 하나면 그대로 돌려준다', () => {
    expect(firstSentence('비가 그쳤다.')).toBe('비가 그쳤다.');
  });

  it('문장 부호가 없으면 글 전체를 돌려준다', () => {
    expect(firstSentence('고개를 끄덕이며')).toBe('고개를 끄덕이며');
  });

  it('물음표로 끝나는 첫 문장을 자른다', () => {
    expect(firstSentence('정말 갈 거야? 나는 모르겠다.')).toBe('정말 갈 거야?');
  });

  it('느낌표로 끝나는 첫 문장을 자른다', () => {
    expect(firstSentence('멈춰! 그가 소리쳤다.')).toBe('멈춰!');
  });

  it('물음표와 느낌표가 이어지면 한 묶음으로 본다', () => {
    expect(firstSentence('뭐라고?! 다시 말해 봐.')).toBe('뭐라고?!');
  });

  it('마침표 세 개가 이어지면 한 묶음으로 본다', () => {
    expect(firstSentence('그게... 아니야. 틀렸어.')).toBe('그게...');
  });

  it('말줄임표 문자에서 문장이 끝난다', () => {
    expect(firstSentence('글쎄… 잘 모르겠다.')).toBe('글쎄…');
  });

  it('숫자 안의 마침표에서는 끝나지 않는다', () => {
    expect(firstSentence('3.5초가 지났다. 문이 열렸다.')).toBe('3.5초가 지났다.');
  });

  it('부호 바로 뒤에 글자가 이어지면 끝으로 보지 않는다', () => {
    expect(firstSentence('버전 1.2가 나왔다. 다음 글.')).toBe('버전 1.2가 나왔다.');
  });

  it('줄바꿈 앞에서도 문장이 끝난다', () => {
    expect(firstSentence('첫째 줄이다.\n둘째 줄이다.')).toBe('첫째 줄이다.');
  });

  it('끝에 공백과 줄바꿈이 있어도 첫 문장만 돌려준다', () => {
    expect(firstSentence('문을 열었다. \n')).toBe('문을 열었다.');
  });

  it('빈 글이면 빈 글을 돌려준다', () => {
    expect(firstSentence('')).toBe('');
  });

  it('공백뿐인 글이면 그대로 돌려준다', () => {
    expect(firstSentence('   ')).toBe('   ');
  });
});

describe('foldPiece', () => {
  it('문장이 둘이면 접는다', () => {
    expect(foldPiece('창문을 닫았다. 방이 조용해졌다.')).toEqual({
      kind: 'fold',
      first: '창문을 닫았다.',
    });
  });

  it('문장이 셋이면 접는다', () => {
    expect(foldPiece('불을 켰다. 책상에 앉았다. 편지를 펼쳤다.')).toEqual({
      kind: 'fold',
      first: '불을 켰다.',
    });
  });

  it('문장이 하나면 그대로 둔다', () => {
    expect(foldPiece('비가 그쳤다.')).toEqual({ kind: 'keep' });
  });

  it('문장 부호가 없는 글은 그대로 둔다', () => {
    expect(foldPiece('고개를 끄덕이며')).toEqual({ kind: 'keep' });
  });

  it('첫 문장이 아직 끝나지 않은 글은 그대로 둔다', () => {
    expect(foldPiece('서윤은 팔짱을 낀 채')).toEqual({ kind: 'keep' });
  });

  it('첫 문장만 끝나고 뒤가 아직 없으면 그대로 둔다', () => {
    expect(foldPiece('문을 열었다.')).toEqual({ kind: 'keep' });
  });

  it('첫 문장 뒤에 공백만 있으면 그대로 둔다', () => {
    expect(foldPiece('문을 열었다. \n ')).toEqual({ kind: 'keep' });
  });

  it('빈 글은 그대로 둔다', () => {
    expect(foldPiece('')).toEqual({ kind: 'keep' });
  });

  it('공백뿐인 글은 그대로 둔다', () => {
    expect(foldPiece('  \n ')).toEqual({ kind: 'keep' });
  });

  it('줄바꿈으로 이어진 두 문장을 접는다', () => {
    expect(foldPiece('첫째 줄이다.\n둘째 줄이다.')).toEqual({
      kind: 'fold',
      first: '첫째 줄이다.',
    });
  });

  it('첫 문장 앞뒤 공백을 뗀다', () => {
    expect(foldPiece('  문을 열었다. 안은 어두웠다.')).toEqual({
      kind: 'fold',
      first: '문을 열었다.',
    });
  });

  it('물음표와 느낌표로 끝나는 첫 문장을 접는다', () => {
    expect(foldPiece('뭐라고?! 다시 말해 봐.')).toEqual({ kind: 'fold', first: '뭐라고?!' });
  });

  it('숫자 안의 마침표를 문장 끝으로 보지 않는다', () => {
    expect(foldPiece('3.5초가 지났다. 문이 열렸다.')).toEqual({
      kind: 'fold',
      first: '3.5초가 지났다.',
    });
  });

  it('말줄임표 뒤에 글이 남으면 접는다', () => {
    expect(foldPiece('글쎄… 잘 모르겠다.')).toEqual({ kind: 'fold', first: '글쎄…' });
  });
});
