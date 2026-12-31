import { describe, expect, it } from 'vitest';
import { createLimiter } from './ask-limit';

const T = Date.parse('2027-01-02T03:00:00Z');

describe('createLimiter — AI를 부르는 횟수', () => {
  it('한 사람은 분마다, 날마다 정한 만큼만', () => {
    const ok = createLimiter({ minute: 2, day: 3, all: 100 });
    expect([ok('a', T), ok('a', T + 1), ok('a', T + 2)]).toEqual([true, true, false]);
    expect([ok('a', T + 60_000), ok('a', T + 60_001)]).toEqual([true, false]); // 하루 세 번
    expect(ok('b', T + 60_002)).toBe(true);
  });
  it('모두 합쳐서도 정한 만큼만, 날이 바뀌면 다시', () => {
    const ok = createLimiter({ minute: 9, day: 9, all: 2 });
    expect([ok('a', T), ok('b', T), ok('c', T)]).toEqual([true, true, false]);
    expect(ok('c', T + 86_400_000)).toBe(true);
  });
});
