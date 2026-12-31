import { describe, expect, it } from 'vitest';
import { priceHeadline, splitReading } from './reading';

describe('splitReading — 숫자만 크게 보이게 나누기', () => {
  it.each([
    ['6,000엔부터', [['num', '6,000'], ['text', '엔부터']]],
    ['약 2시간', [['text', '약'], ['num', '2'], ['text', '시간']]],
    ['만 5–58세', [['text', '만'], ['num', '5–58'], ['text', '세']]],
    ['From ¥6,000', [['text', 'From'], ['num', '¥6,000']]],
    ['6,000円〜', [['num', '6,000'], ['text', '円〜']]],
    ['1박 2일', [['num', '1'], ['text', '박'], ['num', '2'], ['text', '일']]],
    ['130,000~150,000엔', [['num', '130,000~150,000'], ['text', '엔']]]
  ])('%s', (input, parts) => {
    expect(splitReading(input).map((p) => [p.kind, p.value])).toEqual(parts);
  });
  it('숫자가 없으면 글 하나로 둔다', () => {
    expect(splitReading('가격 문의')).toEqual([{ kind: 'text', value: '가격 문의' }]);
  });

  it('금액이 있으면 금액만 숫자로 키운다 — "1인 8,000엔"이 18,000엔처럼 읽히지 않게', () => {
    expect(splitReading('1인 8,000엔')).toEqual([
      { kind: 'text', value: '1인' },
      { kind: 'num', value: '8,000' },
      { kind: 'text', value: '엔' }
    ]);
    expect(splitReading('4시간 배 1척 130,000~150,000 엔')).toEqual([
      { kind: 'text', value: '4시간 배 1척' },
      { kind: 'num', value: '130,000~150,000' },
      { kind: 'text', value: '엔' }
    ]);
    expect(splitReading('¥8,000 per person (2 people)')).toEqual([
      { kind: 'num', value: '¥8,000' },
      { kind: 'text', value: 'per person (2 people)' }
    ]);
  });
});

describe('priceHeadline — 긴 가격 문장에서 첫 금액만 크게', () => {
  it.each([
    ['1인 24,000엔~(2인이상), 2인이상 참가 가능. 추가 1회 다이빙 +5,000엔', '1인 24,000엔~'],
    ['¥105,000 (includes boarding fee for boat diving on day 3)', '¥105,000'],
    ['85,000円（3日目のボートダイビング乗船料込み）', '85,000円'],
    ['From ¥24,000 per person (for 2 dives; varies by dive site)', 'From ¥24,000'],
    ['미들 클래스 130,000~150,000 엔 (4시간 기준 · 배 1척)', '130,000~150,000 엔']
  ])('%s', (value, head) => {
    expect(priceHeadline(value)).toEqual({ head, full: value });
  });
  it('짧은 값과 금액이 없는 문장은 그대로', () => {
    expect(priceHeadline('130,000~150,000 엔')).toEqual({ head: '130,000~150,000 엔', full: null });
    expect(priceHeadline('인원과 일정에 따라 달라 상담 후 안내드립니다')).toEqual({ head: '인원과 일정에 따라 달라 상담 후 안내드립니다', full: null });
  });
});
