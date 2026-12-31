import { describe, expect, it } from 'vitest';
import { ABOUT_DEFAULTS, resolveAbout } from './about';

describe('resolveAbout — 비운 칸에 임시 글이 손님에게 보이지 않는다', () => {
  it('강사 이름을 비우면 이름 자리도 비운다', () => {
    expect(resolveAbout({ instructorName: '' }).instructorName).toBe('');
    expect(resolveAbout({ instructorName: '포뇨' }).instructorName).toBe('포뇨');
  });
  it('기본 글 어디에도 "채워 넣으세요" 같은 안내가 없다', () => {
    expect(JSON.stringify(ABOUT_DEFAULTS)).not.toMatch(/채워 넣|\(대표 강사/);
  });
});
