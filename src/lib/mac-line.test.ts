import { describe, expect, it } from 'vitest';
import { JOB_LIFE, createDesk, lineOf, open, readAgy, seal, type Job } from './mac-line';

const line = lineOf('secret-a');
const job = (id: string, at = 1000, prompt = '글'): Job => ({ id, at, prompt });

describe('사이트와 맥 사이의 봉투', () => {
  it('같은 열쇠로 봉한 것만 열린다', () => {
    const letter = seal(line.key, job('1'));
    expect(open(line.key, letter)).toEqual(job('1'));
    expect(open(lineOf('secret-b').key, letter)).toBeNull();
  });
  it('봉투에는 글이 보이지 않고, 한 글자라도 바뀌면 열리지 않는다', () => {
    const letter = seal(line.key, { text: '손님 이야기' });
    expect(letter).not.toContain('손님');
    expect(open(line.key, letter.slice(0, -2) + (letter.endsWith('AA') ? 'BB' : 'AA'))).toBeNull();
    for (const bad of ['', '???', null, undefined, 3, {}]) expect(open(line.key, bad)).toBeNull();
  });
  it('자리 이름에서 열쇠를 알 수 없고, 열쇠가 다르면 자리도 다르다', () => {
    expect(line.topic).not.toContain('secret');
    expect(line.topic).not.toBe(lineOf('secret-b').topic);
    expect(lineOf('secret-a').topic).toBe(line.topic);
  });
});

describe('맥이 일을 받는 자리', () => {
  it('같은 부탁을 두 번 받지 않는다', () => {
    const desk = createDesk();
    expect(desk.take(job('1'), 1000)).toBe('ok');
    expect(desk.take(job('1'), 1200)).toBe('again');
  });
  it('오래된 부탁, 너무 긴 글, 꼴이 다른 것은 받지 않는다', () => {
    const desk = createDesk();
    expect(desk.take(job('1', 1000), 1000 + JOB_LIFE + 1)).toBe('no');
    expect(desk.take(job('2', 1000 + JOB_LIFE + 1), 1000)).toBe('no');
    expect(desk.take(job('3', 1000, '가'.repeat(20001)), 1000)).toBe('no');
    expect(desk.take({ id: 5 }, 1000)).toBe('no');
    expect(desk.take(null, 1000)).toBe('no');
    expect(desk.take(job('4', 1000, '  '), 1000)).toBe('no');
  });
  it('1분에, 하루에 정한 만큼만 받는다', () => {
    const desk = createDesk({ perMinute: 2, perDay: 3 });
    const at = (n: number) => desk.take(job(`j${n}`, n), n);
    expect([at(1), at(2), at(3)]).toEqual(['ok', 'ok', 'full']);
    expect(at(60_002)).toBe('ok');
    expect(at(125_000)).toBe('full'); // 하루치를 다 썼다
    expect(at(86_400_000 + 130_000)).toBe('ok');
  });
});

describe('Gemini 도구의 답 읽기', () => {
  it('잘 끝난 답의 글만 쓴다', () => {
    expect(readAgy('{"status":"SUCCESS","response":"다듬은 글이에요.\\n"}')).toBe('다듬은 글이에요.');
    expect(readAgy('안내 말\n{"status":"SUCCESS","response":"글"}')).toBe('글');
    expect(readAgy('{"status":"ERROR","response":"","error":"quota"}')).toBeNull();
    expect(readAgy('{"status":"SUCCESS","response":" "}')).toBeNull();
    expect(readAgy('')).toBeNull();
  });
});
